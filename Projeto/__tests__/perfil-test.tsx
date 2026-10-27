import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { ApiErro, api, type Post, type RelacaoAmizade } from '@/api';
import { definirTransporte } from '@/api/cliente';
import { SENHA_MOCK } from '@/api/mock/dados';
import { configurarMock, transporteMock } from '@/api/mock/transporte-mock';
import type { Requisicao } from '@/api/transporte';

jest.setTimeout(30_000);

const chamadas: Requisicao[] = [];

beforeEach(async () => {
  configurarMock({ atrasoMs: 0, taxaFalha: 0 });
  chamadas.length = 0;
  definirTransporte(async (requisicao) => {
    chamadas.push(requisicao);
    return transporteMock(requisicao);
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

describe('api de perfil', () => {
  beforeEach(async () => {
    await api.auth.entrar({ login: 'ana@teste.com', senha: SENHA_MOCK });
  });

  test.each<[string, RelacaoAmizade, boolean]>([
    ['anasouza', 'eu_mesmo', false],
    ['brunolima', 'aceita', true],
    ['carlamendes', 'pendente_recebida', true],
    ['diegorocha', 'pendente_enviada', true],
    ['elisaprado', 'nenhuma', false],
  ])('@%s visto pela Ana: amizade %s', async (usuario, amizade, temId) => {
    const perfil = await api.usuarios.buscarPerfil(usuario);
    expect(perfil).toMatchObject({ usuario, amizade });
    expect(perfil.amizade_id === null).toBe(!temId);
    expect(Number.isInteger(perfil.total_postagens)).toBe(true);
  });

  test('busca pelo @ em /usuarios/{usuario}', async () => {
    await api.usuarios.buscarPerfil('brunolima');
    expect(chamadas.at(-1)).toMatchObject({ metodo: 'GET', caminho: '/usuarios/brunolima' });
  });

  test('@ inexistente vira 404 usuario_nao_encontrado', async () => {
    const erro = await capturarErro(api.usuarios.buscarPerfil('ninguem'));
    expect(erro).toMatchObject({ codigo: 'usuario_nao_encontrado', status: 404 });
  });

  test('postagens do usuario paginam por cursor, so dele e mais recentes primeiro', async () => {
    const perfil = await api.usuarios.buscarPerfil('anasouza');
    const todas: Post[] = [];
    let cursor: string | null = null;
    do {
      const pagina = await api.usuarios.listarPostagens('anasouza', cursor, 2);
      expect(pagina.posts.length).toBeLessThanOrEqual(2);
      todas.push(...pagina.posts);
      cursor = pagina.proximoCursor;
    } while (cursor);

    expect(todas).toHaveLength(perfil.total_postagens);
    expect(todas.every((p) => p.autor.usuario === 'anasouza')).toBe(true);
    const datas = todas.map((p) => p.criado_em);
    expect(datas).toEqual([...datas].sort().reverse());
  });
});

describe('tela de perfil', () => {
  async function entrar() {
    await renderRouter('./src/app');
    await waitFor(() => expect(screen.getByPlaceholderText('E-mail ou usuario')).toBeOnTheScreen());
    await fireEvent.changeText(screen.getByPlaceholderText('E-mail ou usuario'), 'ana@teste.com');
    await fireEvent.changeText(screen.getByPlaceholderText('Senha'), SENHA_MOCK);
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(screen.getAllByText(/Bruno Lima/).length).toBeGreaterThan(0));
  }

  async function abrirPerfil(usuario: string) {
    await act(async () => router.push(`/usuario/${usuario}`));
  }

  test('tocar no autor do post abre o perfil dele', async () => {
    await entrar();
    await fireEvent.press(screen.getAllByLabelText('Ver perfil de Bruno Lima')[0]);

    await waitFor(() => expect(screen.getByText('@brunolima')).toBeOnTheScreen());
    expect(screen.getByLabelText('Amigos')).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Desfazer' })).toBeOnTheScreen();
  });

  test.each<[string, string]>([
    ['anasouza', 'Editar perfil'],
    ['carlamendes', 'Aceitar'],
    ['diegorocha', 'Cancelar'],
    ['elisaprado', 'Adicionar amigo'],
  ])('botao decidido pela amizade: @%s mostra "%s"', async (usuario, rotulo) => {
    await entrar();
    await abrirPerfil(usuario);
    await waitFor(() => expect(screen.getByRole('button', { name: rotulo })).toBeOnTheScreen());
  });

  test('mostra nome, @, curso, ano, bio, amigos e "Publicacoes (n)"', async () => {
    await entrar();
    const perfil = await api.usuarios.buscarPerfil('anasouza');
    await abrirPerfil('anasouza');

    await waitFor(() => expect(screen.getByText('@anasouza')).toBeOnTheScreen());
    expect(screen.getAllByText('Ana Souza').length).toBeGreaterThan(0);
    // No cabecalho e em cada post da pessoa.
    expect(screen.getAllByLabelText('Curso: Direito').length).toBeGreaterThan(1);
    expect(screen.getByText('4o Ano')).toBeOnTheScreen();
    expect(screen.getByText('Designer e fotografa nas horas vagas.')).toBeOnTheScreen();
    // O back tem amizades, nao seguidores: a Ana tem 1 amigo aceito (Bruno).
    expect(screen.getByText('1 amigo')).toBeOnTheScreen();
    expect(screen.getByText(`${perfil.total_postagens} publicacoes`)).toBeOnTheScreen();
    expect(screen.getByText(`Publicacoes (${perfil.total_postagens})`)).toBeOnTheScreen();
  });

  test('perfil sem curso, ano e bio nao mostra essas linhas', async () => {
    await entrar();
    await abrirPerfil('elisaprado');
    await waitFor(() => expect(screen.getByText('@elisaprado')).toBeOnTheScreen());
    // A Elisa tem curso e ano no mock, mas bio vazia.
    expect(screen.getAllByLabelText('Curso: Docente').length).toBeGreaterThan(0);
    expect(screen.queryByText('Designer e fotografa nas horas vagas.')).toBeNull();
  });

  test('rolagem pede a proxima pagina com o cursor recebido', async () => {
    // Primeira pagina do perfil vem com cursor; a segunda fecha a lista.
    definirTransporte(async (requisicao) => {
      chamadas.push(requisicao);
      if (requisicao.caminho === '/usuarios/anasouza/postagens') {
        const resposta = await transporteMock({ ...requisicao, query: { limite: 2 } });
        const corpo = resposta.corpo as { dados: Post[] };
        const segunda = Boolean(requisicao.query?.cursor);
        return {
          status: 200,
          corpo: {
            dados: segunda ? [] : corpo.dados,
            meta: { proximo_cursor: segunda ? null : 'CURSOR-1' },
          },
        };
      }
      return transporteMock(requisicao);
    });
    await entrar();
    await abrirPerfil('anasouza');
    await waitFor(() => expect(screen.getByTestId('postagens-do-usuario')).toBeOnTheScreen());

    const doPerfil = () => chamadas.filter((c) => c.caminho === '/usuarios/anasouza/postagens');
    expect(doPerfil()).toHaveLength(1);
    expect(doPerfil()[0].query?.cursor).toBeUndefined();

    await fireEvent(screen.getByTestId('postagens-do-usuario'), 'endReached');
    await waitFor(() => expect(doPerfil()).toHaveLength(2));
    expect(doPerfil()[1].query?.cursor).toBe('CURSOR-1');
  });

  test('aba Perfil mostra o proprio perfil, igual a tocar na propria foto, com Sair', async () => {
    await entrar();
    await fireEvent.press(screen.getByLabelText('Perfil'));

    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Editar perfil' })).toBeOnTheScreen(),
    );
    expect(screen.getByText('@anasouza')).toBeOnTheScreen();
    expect(chamadas.some((c) => c.caminho === '/usuarios/anasouza/postagens')).toBe(true);

    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));
    await waitFor(() => expect(screen.getByPlaceholderText('E-mail ou usuario')).toBeOnTheScreen());
  });

  test('@ inexistente mostra usuario nao encontrado', async () => {
    await entrar();
    await abrirPerfil('ninguem');
    await waitFor(() => expect(screen.getByText('Usuario nao encontrado')).toBeOnTheScreen());
  });
});
