import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { api } from '@/api';
import { definirTransporte } from '@/api/cliente';
import { SENHA_MOCK } from '@/api/mock/dados';
import { configurarMock, transporteMock } from '@/api/mock/transporte-mock';
import type { Requisicao } from '@/api/transporte';

jest.setTimeout(30_000);

// O que a "galeria" devolve no proximo toque em "Adicionar foto ou video".
let mockEscolhido: { uri: string; type: 'image' | 'video' } = {
  uri: 'file:///foto.jpg',
  type: 'image',
};
jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(async () => ({ canceled: false, assets: [mockEscolhido] })),
}));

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

async function abrirConversaComCarla() {
  await renderRouter('./src/app');
  await waitFor(() => expect(screen.getByPlaceholderText('E-mail ou usuario')).toBeOnTheScreen());
  await fireEvent.changeText(screen.getByPlaceholderText('E-mail ou usuario'), 'ana@teste.com');
  await fireEvent.changeText(screen.getByPlaceholderText('Senha'), SENHA_MOCK);
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
  await waitFor(() => expect(screen.getByTestId('feed')).toBeOnTheScreen());

  await fireEvent.press(screen.getByLabelText(/^Mensagens/));
  await fireEvent.press(await screen.findByLabelText(/^Conversa com Carla Mendes/));
  await waitFor(() => expect(screen.getByTestId('mensagens')).toBeOnTheScreen());
}

async function anexarEEnviar(escolhido: typeof mockEscolhido) {
  mockEscolhido = escolhido;
  await fireEvent.press(screen.getByRole('button', { name: 'Adicionar foto ou video' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Enviar mensagem' }));
}

test('video: sobe o arquivo, envia a mensagem com a url e abre em tela cheia', async () => {
  await abrirConversaComCarla();
  mockEscolhido = { uri: 'file:///video.mp4', type: 'video' };
  await fireEvent.press(screen.getByRole('button', { name: 'Adicionar foto ou video' }));
  expect(screen.getByLabelText('Video anexado')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Enviar mensagem' }));

  // Primeiro o upload, depois a mensagem apontando para a url devolvida.
  await waitFor(() =>
    expect(chamadas.some((c) => c.metodo === 'POST' && c.caminho === '/conversas/2/mensagens')).toBe(
      true,
    ),
  );
  const upload = chamadas.findIndex((c) => c.caminho === '/midias');
  const mensagem = chamadas.findIndex((c) => c.caminho === '/conversas/2/mensagens' && c.metodo === 'POST');
  expect(upload).toBeGreaterThan(-1);
  expect(upload).toBeLessThan(mensagem);
  expect(chamadas[upload].corpo).toEqual({ tipo: 'video', uri: 'file:///video.mp4' });
  expect(chamadas[mensagem].corpo).toEqual({
    conteudo: '',
    midia: { tipo: 'video', url: 'file:///video.mp4' },
  });

  await fireEvent.press(screen.getByLabelText('Abrir video em tela cheia'));
  await waitFor(() => expect(screen.getByLabelText('Video em tela cheia')).toBeOnTheScreen());
  expect(screen.getByText('Voce')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Fechar video' }));
  await waitFor(() => expect(screen.queryByLabelText('Video em tela cheia')).toBeNull());
});

test('foto: aparece no balao e abre em tela cheia', async () => {
  await abrirConversaComCarla();
  await anexarEEnviar({ uri: 'file:///foto.jpg', type: 'image' });

  await fireEvent.press(await screen.findByLabelText('Abrir foto em tela cheia'));
  await waitFor(() => expect(screen.getByLabelText('Foto em tela cheia')).toBeOnTheScreen());

  await fireEvent.press(screen.getByRole('button', { name: 'Fechar foto' }));
  await waitFor(() => expect(screen.queryByLabelText('Foto em tela cheia')).toBeNull());
});

test('a lista de conversas resume a ultima midia como Foto ou Video', async () => {
  await api.auth.entrar({ login: 'ana@teste.com', senha: SENHA_MOCK });
  await api.conversas.enviar(3, '', { tipo: 'video', uri: 'file:///outro.mp4' });

  const conversa = (await api.conversas.listar()).find((c) => c.id === 3);
  expect(conversa?.ultima_mensagem).toMatchObject({
    conteudo: '',
    midia: { tipo: 'video', url: 'file:///outro.mp4' },
  });
});
