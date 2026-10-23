import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { ApiErro, api } from '@/api';
import { definirTransporte } from '@/api/cliente';
import { SENHA_MOCK } from '@/api/mock/dados';
import { configurarMock, transporteMock } from '@/api/mock/transporte-mock';
import type { Requisicao, RespostaBruta } from '@/api/transporte';

jest.setTimeout(30_000);

// Repassa ao mock, mas deixa o teste interceptar rotas especificas.
let interceptar: ((requisicao: Requisicao) => Promise<RespostaBruta> | null) | null;

beforeEach(async () => {
  configurarMock({ atrasoMs: 0, taxaFalha: 0 });
  interceptar = null;
  definirTransporte(async (requisicao) => {
    const resposta = interceptar?.(requisicao);
    return resposta ?? transporteMock(requisicao);
  });
  await api.auth.sair();
});

afterEach(() => {
  jest.useRealTimers();
});

async function capturarErro(promessa: Promise<unknown>): Promise<ApiErro> {
  try {
    await promessa;
  } catch (erro) {
    if (erro instanceof ApiErro) return erro;
    throw erro;
  }
  throw new Error('era esperado um ApiErro');
}

describe('api de curtidas', () => {
  beforeEach(async () => {
    await api.auth.entrar({ login: 'ana@teste.com', senha: SENHA_MOCK });
  });

  test('PUT e DELETE sao idempotentes', async () => {
    const { posts } = await api.posts.listarFeed();
    const post = posts.find((p) => !p.curtido_por_mim)!;

    const curtido = await api.posts.curtir(post.id);
    expect(curtido).toEqual({ curtidas: post.curtidas + 1, curtido_por_mim: true });
    expect(await api.posts.curtir(post.id)).toEqual(curtido);

    const descurtido = await api.posts.descurtir(post.id);
    expect(descurtido).toEqual({ curtidas: post.curtidas, curtido_por_mim: false });
    expect(await api.posts.descurtir(post.id)).toEqual(descurtido);
  });

  test('usa PUT e DELETE em /postagens/{id}/curtida, sem corpo', async () => {
    const chamadas: Requisicao[] = [];
    interceptar = (requisicao) => {
      chamadas.push(requisicao);
      return null;
    };
    const { posts } = await api.posts.listarFeed();
    await api.posts.curtir(posts[0].id);
    await api.posts.descurtir(posts[0].id);

    const curtidas = chamadas.filter((c) => c.caminho.endsWith('/curtida'));
    expect(curtidas.map((c) => [c.metodo, c.caminho, c.corpo])).toEqual([
      ['PUT', `/postagens/${posts[0].id}/curtida`, undefined],
      ['DELETE', `/postagens/${posts[0].id}/curtida`, undefined],
    ]);
  });
});

describe('api de comentarios', () => {
  beforeEach(async () => {
    await api.auth.entrar({ login: 'ana@teste.com', senha: SENHA_MOCK });
  });

  test('pagina em ordem crescente de data ate proximo_cursor nulo', async () => {
    const { posts } = await api.posts.listarFeed(null, 50);
    const post = posts.find((p) => p.comentarios > 20 && p.comentarios < 300)!;

    const todos = [];
    let cursor: string | null = null;
    do {
      const pagina = await api.comentarios.listar(post.id, cursor);
      expect(pagina.comentarios.length).toBeLessThanOrEqual(20);
      todos.push(...pagina.comentarios);
      cursor = pagina.proximoCursor;
    } while (cursor);

    expect(todos).toHaveLength(post.comentarios);
    const datas = todos.map((c) => c.criado_em);
    expect(datas).toEqual([...datas].sort());
  });

  test('POST cria o comentario no fim da conversa', async () => {
    const { posts } = await api.posts.listarFeed();
    const post = posts.find((p) => p.comentarios === 2)!;

    const novo = await api.comentarios.criar(post.id, 'Boa!');
    expect(novo).toMatchObject({ conteudo: 'Boa!', autor: { usuario: 'anasouza' } });

    const { comentarios } = await api.comentarios.listar(post.id);
    expect(comentarios.map((c) => c.id)).toEqual([expect.any(Number), expect.any(Number), novo.id]);
  });

  test('comentario vazio vira dados_invalidos', async () => {
    const { posts } = await api.posts.listarFeed();
    const erro = await capturarErro(api.comentarios.criar(posts[0].id, '  '));
    expect(erro).toMatchObject({ codigo: 'dados_invalidos', status: 422 });
  });
});

describe('na tela', () => {
  const autor = { id: 1, nome: 'Ana Paula', usuario: 'anapaula', avatar_url: null };
  const postUnico = {
    id: 88,
    autor,
    conteudo: 'texto do post',
    criado_em: new Date().toISOString(),
    curtidas: 3201,
    comentarios: 2,
    curtido_por_mim: false,
  };

  // Feed com um post so, para os testes saberem exatamente o que esta na tela.
  function feedComUmPost(extra?: (requisicao: Requisicao) => Promise<RespostaBruta> | null) {
    interceptar = (requisicao) => {
      if (requisicao.caminho === '/feed') {
        return Promise.resolve({
          status: 200,
          corpo: { dados: [postUnico], meta: { proximo_cursor: null } },
        });
      }
      return extra?.(requisicao) ?? null;
    };
  }

  async function entrarNoFeed() {
    await renderRouter('./src/app');
    await waitFor(() => expect(screen.getByPlaceholderText('E-mail ou usuario')).toBeOnTheScreen());
    await fireEvent.changeText(screen.getByPlaceholderText('E-mail ou usuario'), 'ana@teste.com');
    await fireEvent.changeText(screen.getByPlaceholderText('Senha'), SENHA_MOCK);
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(screen.getByText('texto do post')).toBeOnTheScreen());
  }

  test('curtida e otimista: muda na hora e fica com o valor do servidor', async () => {
    let responder: (resposta: RespostaBruta) => void = () => {};
    feedComUmPost((requisicao) =>
      requisicao.caminho === '/postagens/88/curtida'
        ? new Promise((resolver) => (responder = resolver))
        : null,
    );
    await entrarNoFeed();

    await fireEvent.press(screen.getByLabelText('3,2 mil curtidas'));
    // Ainda sem resposta do servidor, a tela ja mostra a curtida.
    expect(screen.getByLabelText('3,2 mil curtidas')).toBeSelected();

    await act(async () => {
      responder({ status: 200, corpo: { dados: { curtidas: 3300, curtido_por_mim: true } } });
    });
    await waitFor(() => expect(screen.getByLabelText('3,3 mil curtidas')).toBeOnTheScreen());
  });

  test('falha na curtida reverte para o estado anterior', async () => {
    let falhar: () => void = () => {};
    feedComUmPost((requisicao) =>
      requisicao.caminho === '/postagens/88/curtida'
        ? new Promise((_, rejeitar) => (falhar = () => rejeitar(new TypeError('sem rede'))))
        : null,
    );
    await entrarNoFeed();

    await fireEvent.press(screen.getByLabelText('3,2 mil curtidas'));
    expect(screen.getByLabelText('3,2 mil curtidas')).toBeSelected();

    await act(async () => falhar());
    await waitFor(() =>
      expect(screen.getByLabelText('3,2 mil curtidas')).not.toBeSelected(),
    );
  });

  test('balao abre os comentarios, mais antigos primeiro, e permite comentar', async () => {
    const antigo = { id: 1, autor, conteudo: 'Primeiro!', criado_em: '2026-09-04T15:00:00Z' };
    const recente = { id: 2, autor, conteudo: 'Segundo', criado_em: '2026-09-04T16:00:00Z' };
    feedComUmPost((requisicao) => {
      if (requisicao.caminho !== '/postagens/88/comentarios') return null;
      if (requisicao.metodo === 'GET') {
        return Promise.resolve({
          status: 200,
          corpo: { dados: [antigo, recente], meta: { proximo_cursor: null } },
        });
      }
      return Promise.resolve({
        status: 201,
        corpo: {
          dados: { id: 3, autor, conteudo: 'Meu comentario', criado_em: new Date().toISOString() },
        },
      });
    });
    await entrarNoFeed();

    await fireEvent.press(screen.getByLabelText('2 comentarios'));
    await waitFor(() => expect(screen.getByText('Primeiro!')).toBeOnTheScreen());
    const textos = screen.getAllByText(/Primeiro!|Segundo/).map((t) => t.props.children);
    expect(textos).toEqual(['Primeiro!', 'Segundo']);

    await fireEvent.changeText(
      screen.getByPlaceholderText('Escreva um comentario...'),
      'Meu comentario',
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar comentario' }));

    await waitFor(() => expect(screen.getByText('Meu comentario')).toBeOnTheScreen());
    expect(screen.getByLabelText('3 comentarios')).toBeOnTheScreen();
    expect(screen.getByPlaceholderText('Escreva um comentario...')).toHaveDisplayValue('');
  });
});
