import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { api } from '@/api';
import { definirTransporte } from '@/api/cliente';
import { SENHA_MOCK } from '@/api/mock/dados';
import { configurarMock, transporteMock } from '@/api/mock/transporte-mock';

jest.setTimeout(30_000);

const postComFoto = {
  id: 88,
  autor: { id: 2, nome: 'Bruno Lima', usuario: 'brunolima', avatar_url: null },
  conteudo: 'olha essa foto',
  criado_em: new Date().toISOString(),
  curtidas: 3201,
  comentarios: 0,
  curtido_por_mim: false,
  midia: { tipo: 'imagem', url: 'https://exemplo.com/foto.jpg' },
};

beforeEach(async () => {
  configurarMock({ atrasoMs: 0, taxaFalha: 0 });
  // Feed com um unico post com foto; curtida e comentarios respondem como o servidor.
  definirTransporte(async (requisicao) => {
    if (requisicao.caminho === '/feed') {
      return { status: 200, corpo: { dados: [postComFoto], meta: { proximo_cursor: null } } };
    }
    if (requisicao.caminho === '/postagens/88/curtida') {
      return { status: 200, corpo: { dados: { curtidas: 3202, curtido_por_mim: true } } };
    }
    if (requisicao.caminho === '/postagens/88/comentarios') {
      return { status: 200, corpo: { dados: [], meta: { proximo_cursor: null } } };
    }
    return transporteMock(requisicao);
  });
  await api.auth.sair();
});

afterEach(() => {
  jest.useRealTimers();
});

async function abrirFoto() {
  await renderRouter('./src/app');
  await waitFor(() => expect(screen.getByPlaceholderText('E-mail ou usuario')).toBeOnTheScreen());
  await fireEvent.changeText(screen.getByPlaceholderText('E-mail ou usuario'), 'ana@teste.com');
  await fireEvent.changeText(screen.getByPlaceholderText('Senha'), SENHA_MOCK);
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
  await waitFor(() => expect(screen.getByText('olha essa foto')).toBeOnTheScreen());

  await fireEvent.press(screen.getByLabelText('Abrir foto em tela cheia'));
  await waitFor(() => expect(screen.getByLabelText('Fechar foto')).toBeOnTheScreen());
}

test('tocar na foto abre em tela cheia com o autor em cima e as acoes embaixo', async () => {
  await abrirFoto();
  expect(screen.getByLabelText('Foto de Bruno Lima')).toBeOnTheScreen();
  expect(screen.getByText(/@brunolima ·/)).toBeOnTheScreen();
  // Card e tela cheia mostram a mesma contagem.
  expect(screen.getAllByLabelText('3,2 mil curtidas')).toHaveLength(2);

  await fireEvent.press(screen.getByLabelText('Fechar foto'));
  await waitFor(() => expect(screen.queryByLabelText('Fechar foto')).toBeNull());
});

test('curtir na tela cheia tambem curte o post no feed', async () => {
  await abrirFoto();
  await fireEvent.press(screen.getAllByLabelText('3,2 mil curtidas')[1]);

  await waitFor(() =>
    screen.getAllByLabelText('3,2 mil curtidas').forEach((botao) => expect(botao).toBeSelected()),
  );
});

test('o balao fecha a foto e abre os comentarios do post', async () => {
  await abrirFoto();
  await fireEvent.press(screen.getAllByLabelText('0 comentarios')[1]);

  await waitFor(() => expect(screen.queryByLabelText('Fechar foto')).toBeNull());
  await waitFor(() =>
    expect(screen.getByPlaceholderText('Escreva um comentario...')).toBeOnTheScreen(),
  );
});

test('tocar no autor fecha a foto e abre o perfil dele', async () => {
  await abrirFoto();
  await fireEvent.press(screen.getAllByLabelText('Ver perfil de Bruno Lima')[1]);

  await waitFor(() => expect(screen.queryByLabelText('Fechar foto')).toBeNull());
  await waitFor(() => expect(screen.getByText('@brunolima')).toBeOnTheScreen());
});

test('post com video mostra a capa com play e abre o player em tela cheia', async () => {
  definirTransporte(async (requisicao) => {
    if (requisicao.caminho === '/feed') {
      const postComVideo = {
        ...postComFoto,
        conteudo: 'olha esse video',
        midia: { tipo: 'video', url: 'https://exemplo.com/video.mp4' },
      };
      return { status: 200, corpo: { dados: [postComVideo], meta: { proximo_cursor: null } } };
    }
    return transporteMock(requisicao);
  });
  await renderRouter('./src/app');
  await waitFor(() => expect(screen.getByPlaceholderText('E-mail ou usuario')).toBeOnTheScreen());
  await fireEvent.changeText(screen.getByPlaceholderText('E-mail ou usuario'), 'ana@teste.com');
  await fireEvent.changeText(screen.getByPlaceholderText('Senha'), SENHA_MOCK);
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
  await waitFor(() => expect(screen.getByText('olha esse video')).toBeOnTheScreen());

  await fireEvent.press(screen.getByLabelText('Abrir video em tela cheia'));
  await waitFor(() => expect(screen.getByLabelText('Video em tela cheia')).toBeOnTheScreen());
  // Mesmo layout da foto: autor em cima, curtir e comentar embaixo.
  expect(screen.getAllByLabelText('3,2 mil curtidas')).toHaveLength(2);

  await fireEvent.press(screen.getByRole('button', { name: 'Fechar video' }));
  await waitFor(() => expect(screen.queryByLabelText('Video em tela cheia')).toBeNull());
});
