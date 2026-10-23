import * as ImagePicker from 'expo-image-picker';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { ApiErro, aoPostagemCriada, api, LIMITE_CONTEUDO } from '@/api';
import { definirTransporte } from '@/api/cliente';
import { GATILHO_MODERACAO_INDISPONIVEL, SENHA_MOCK } from '@/api/mock/dados';
import { configurarMock, transporteMock } from '@/api/mock/transporte-mock';
import type { Requisicao, RespostaBruta } from '@/api/transporte';

jest.setTimeout(30_000);

// O que a "galeria" devolve no proximo toque em "Adicionar foto ou video".
let mockEscolhido: { uri: string; type: 'image' | 'video' } = {
  uri: 'file:///foto.jpg',
  type: 'image',
};
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: false, assets: [mockEscolhido] })),
}));

// Repassa ao mock, mas deixa o teste decidir como /postagens responde.
let postagens: ((requisicao: Requisicao) => Promise<RespostaBruta>) | null;

beforeEach(async () => {
  configurarMock({ atrasoMs: 0, taxaFalha: 0 });
  postagens = null;
  definirTransporte(async (requisicao) => {
    if (requisicao.caminho === '/postagens' && postagens) return postagens(requisicao);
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

describe('api.posts.criarPostagem', () => {
  beforeEach(async () => {
    await api.auth.entrar({ login: 'ana@teste.com', senha: SENHA_MOCK });
  });

  test('201 devolve a postagem e avisa quem ouve', async () => {
    const ouvinte = jest.fn();
    const remover = aoPostagemCriada(ouvinte);

    const post = await api.posts.criarPostagem('Ola, turma!');
    expect(post).toMatchObject({
      conteudo: 'Ola, turma!',
      curtidas: 0,
      comentarios: 0,
      curtido_por_mim: false,
      autor: { usuario: 'anasouza' },
    });
    expect(ouvinte).toHaveBeenCalledWith(post);

    const { posts } = await api.posts.listarFeed();
    expect(posts[0].id).toBe(post.id);
    remover();
  });

  test('422 conteudo_reprovado traz o motivo e nao grava', async () => {
    const ouvinte = jest.fn();
    const remover = aoPostagemCriada(ouvinte);

    const erro = await capturarErro(api.posts.criarPostagem('vou te matar'));
    expect(erro).toMatchObject({ codigo: 'conteudo_reprovado', status: 422, motivo: 'violencia' });
    expect(ouvinte).not.toHaveBeenCalled();
    remover();
  });

  test('503 moderacao_indisponivel', async () => {
    const erro = await capturarErro(api.posts.criarPostagem(`oi ${GATILHO_MODERACAO_INDISPONIVEL}`));
    expect(erro).toMatchObject({ codigo: 'moderacao_indisponivel', status: 503 });
  });

  test('422 dados_invalidos para vazio ou acima do limite', async () => {
    expect(await capturarErro(api.posts.criarPostagem('   '))).toMatchObject({
      codigo: 'dados_invalidos',
      status: 422,
    });
    expect(
      await capturarErro(api.posts.criarPostagem('a'.repeat(LIMITE_CONTEUDO + 1))),
    ).toMatchObject({ codigo: 'dados_invalidos', status: 422 });
  });
});

describe('tela de nova postagem', () => {
  async function abrirComposicao() {
    await renderRouter('./src/app');
    await waitFor(() => expect(screen.getByPlaceholderText('E-mail ou usuario')).toBeOnTheScreen());
    await fireEvent.changeText(screen.getByPlaceholderText('E-mail ou usuario'), 'ana@teste.com');
    await fireEvent.changeText(screen.getByPlaceholderText('Senha'), SENHA_MOCK);
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(screen.getAllByText(/Ana Souza/).length).toBeGreaterThan(0));

    await fireEvent.press(screen.getByRole('button', { name: 'Nova postagem' }));
    await waitFor(() =>
      expect(screen.getByPlaceholderText('O que esta acontecendo na Toledo?')).toBeOnTheScreen(),
    );
  }

  const campo = () => screen.getByPlaceholderText('O que esta acontecendo na Toledo?');
  const publicar = () => screen.getByRole('button', { name: 'Publicar' });

  test('contador de caracteres e botao bloqueado acima de 280', async () => {
    await abrirComposicao();
    expect(publicar()).toBeDisabled();

    await fireEvent.changeText(campo(), 'abc');
    expect(screen.getByText(`3/${LIMITE_CONTEUDO}`)).toBeOnTheScreen();
    expect(publicar()).toBeEnabled();

    await fireEvent.changeText(campo(), 'a'.repeat(LIMITE_CONTEUDO + 1));
    expect(screen.getByText(`${LIMITE_CONTEUDO + 1}/${LIMITE_CONTEUDO}`)).toBeOnTheScreen();
    expect(publicar()).toBeDisabled();
  });

  test('201 fecha a composicao e insere o post no topo do feed', async () => {
    await abrirComposicao();
    await fireEvent.changeText(campo(), 'Meu primeiro post no app');
    await fireEvent.press(publicar());

    await waitFor(() => expect(screen.getByText('Meu primeiro post no app')).toBeOnTheScreen());
    expect(screen.queryByPlaceholderText('O que esta acontecendo na Toledo?')).toBeNull();
  });

  test('mostra o indicador de analise enquanto a moderacao responde', async () => {
    let responder: (resposta: RespostaBruta) => void = () => {};
    postagens = () => new Promise((resolver) => (responder = resolver));

    await abrirComposicao();
    await fireEvent.changeText(campo(), 'Texto em analise');
    await fireEvent.press(publicar());

    await waitFor(() => expect(screen.getByText('Analisando seu post...')).toBeOnTheScreen());
    await act(async () => {
      responder({
        status: 503,
        corpo: { erro: { codigo: 'moderacao_indisponivel', mensagem: 'Indisponivel.' } },
      });
    });
    await waitFor(() => expect(screen.queryByText('Analisando seu post...')).toBeNull());
  });

  test('422 reprovado mantem o texto e mostra o motivo', async () => {
    await abrirComposicao();
    await fireEvent.changeText(campo(), 'eu odeio todo mundo');
    await fireEvent.press(publicar());

    await waitFor(() =>
      expect(screen.getByText('Este conteudo viola as regras da comunidade.')).toBeOnTheScreen(),
    );
    expect(screen.getByText('Motivo: Discurso de odio')).toBeOnTheScreen();
    expect(campo()).toHaveDisplayValue('eu odeio todo mundo');
  });

  test('503 mantem o texto e tentar de novo publica', async () => {
    postagens = async () => ({
      status: 503,
      corpo: {
        erro: {
          codigo: 'moderacao_indisponivel',
          mensagem: 'Nao foi possivel analisar seu post agora. Tente de novo.',
        },
      },
    });
    await abrirComposicao();
    await fireEvent.changeText(campo(), 'Post que vai na segunda');
    await fireEvent.press(publicar());

    await waitFor(() => expect(screen.getByText('Tentar de novo')).toBeOnTheScreen());
    expect(campo()).toHaveDisplayValue('Post que vai na segunda');

    postagens = null;
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => expect(screen.getByText('Post que vai na segunda')).toBeOnTheScreen());
    expect(screen.queryByPlaceholderText('O que esta acontecendo na Toledo?')).toBeNull();
  });
});

describe('foto e video na nova postagem', () => {
  async function abrirComposicao() {
    await renderRouter('./src/app');
    await waitFor(() => expect(screen.getByPlaceholderText('E-mail ou usuario')).toBeOnTheScreen());
    await fireEvent.changeText(screen.getByPlaceholderText('E-mail ou usuario'), 'ana@teste.com');
    await fireEvent.changeText(screen.getByPlaceholderText('Senha'), SENHA_MOCK);
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(screen.getAllByText(/Ana Souza/).length).toBeGreaterThan(0));
    await fireEvent.press(screen.getByRole('button', { name: 'Nova postagem' }));
    await waitFor(() =>
      expect(screen.getByPlaceholderText('O que esta acontecendo na Toledo?')).toBeOnTheScreen(),
    );
  }

  test.each<[string, 'image' | 'video', 'imagem' | 'video', string, string]>([
    ['foto', 'image', 'imagem', 'file:///foto.jpg', 'Foto anexada'],
    ['video', 'video', 'video', 'file:///video.mp4', 'Video anexado'],
  ])(
    '%s: a galeria oferece, mostra a previa, sobe o arquivo e publica com a midia',
    async (_nome, tipoGaleria, tipo, uri, previa) => {
      mockEscolhido = { uri, type: tipoGaleria };
      const enviados: Requisicao[] = [];
      postagens = async (requisicao) => {
        enviados.push(requisicao);
        return transporteMock(requisicao);
      };
      await abrirComposicao();

      await fireEvent.press(screen.getByRole('button', { name: 'Adicionar foto ou video' }));
      await waitFor(() => expect(screen.getByLabelText(previa)).toBeOnTheScreen());
      // A galeria e aberta pedindo fotos e videos.
      expect(ImagePicker.launchImageLibraryAsync).toHaveBeenLastCalledWith(
        expect.objectContaining({ mediaTypes: ['images', 'videos'] }),
      );

      await fireEvent.changeText(
        screen.getByPlaceholderText('O que esta acontecendo na Toledo?'),
        `Post com ${tipo}`,
      );
      await fireEvent.press(screen.getByRole('button', { name: 'Publicar' }));

      await waitFor(() => expect(screen.getByText(`Post com ${tipo}`)).toBeOnTheScreen());
      expect(enviados[0].corpo).toEqual({ conteudo: `Post com ${tipo}`, midia: { tipo, url: uri } });
    },
  );
});
