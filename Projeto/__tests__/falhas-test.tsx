import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { api } from '@/api';
import { definirTransporte } from '@/api/cliente';
import { SENHA_MOCK } from '@/api/mock/dados';
import { configurarMock, transporteMock } from '@/api/mock/transporte-mock';
import type { Requisicao } from '@/api/transporte';

// Telas sem rede ou com erro do servidor: mostram o estado certo e "Tentar novamente"
// volta a funcionar quando a rede volta. Nada aqui deve derrubar o app.

jest.setTimeout(30_000);

// Rotas que, enquanto o teste quiser, falham como queda de rede.
let semRede: ((requisicao: Requisicao) => boolean) | null = null;

beforeEach(async () => {
  configurarMock({ atrasoMs: 0, taxaFalha: 0 });
  semRede = null;
  definirTransporte(async (requisicao) => {
    if (semRede?.(requisicao)) throw new TypeError('Network request failed');
    return transporteMock(requisicao);
  });
  await api.auth.sair();
});

afterEach(() => {
  jest.useRealTimers();
});

async function entrar() {
  await renderRouter('./src/app');
  await waitFor(() => expect(screen.getByPlaceholderText('E-mail ou usuario')).toBeOnTheScreen());
  await fireEvent.changeText(screen.getByPlaceholderText('E-mail ou usuario'), 'ana@teste.com');
  await fireEvent.changeText(screen.getByPlaceholderText('Senha'), SENHA_MOCK);
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
  await waitFor(() => expect(screen.getByTestId('feed')).toBeOnTheScreen());
}

async function abrir(caminho: string) {
  await act(async () => router.push(caminho));
}

const caminhoComeca = (prefixo: string) => (r: Requisicao) => r.caminho.startsWith(prefixo);

test('mensagens sem rede: estado offline e tentar de novo carrega a lista', async () => {
  await entrar();
  semRede = (r) => r.caminho === '/conversas';
  await fireEvent.press(screen.getByLabelText(/^Mensagens/));
  await waitFor(() => expect(screen.getByText('Voce esta offline')).toBeOnTheScreen());

  semRede = null;
  await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));
  await waitFor(() => expect(screen.getByTestId('conversas')).toBeOnTheScreen());
});

test('conversa inexistente mostra "Conversa nao encontrada"', async () => {
  await entrar();
  await abrir('/conversa/999');
  await waitFor(() => expect(screen.getByText('Conversa nao encontrada')).toBeOnTheScreen());
});

test('conversa sem rede: erro com tentar de novo', async () => {
  await entrar();
  semRede = caminhoComeca('/conversas/1');
  await abrir('/conversa/1');
  await waitFor(() => expect(screen.getByText('Nao foi possivel carregar')).toBeOnTheScreen());

  semRede = null;
  await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));
  await waitFor(() => expect(screen.getByTestId('mensagens')).toBeOnTheScreen());
});

test('conversa longa: rolar ate o topo pede as mensagens antigas pelo cursor', async () => {
  // So observa as requisicoes (a lista e virtualizada: no Jest so os primeiros itens aparecem).
  const pedidos: Requisicao[] = [];
  semRede = (r) => {
    if (r.caminho === '/conversas/1/mensagens') pedidos.push(r);
    return false;
  };
  await entrar();
  await abrir('/conversa/1');
  await waitFor(() => expect(screen.getByTestId('mensagens')).toBeOnTheScreen());
  expect(pedidos).toHaveLength(1);

  await fireEvent(screen.getByTestId('mensagens'), 'endReached');
  await waitFor(() => expect(pedidos).toHaveLength(2));
  expect(pedidos[1].query?.cursor).toEqual(expect.any(String));
});

test('notificacoes sem rede: estado offline e tentar de novo', async () => {
  await entrar();
  semRede = (r) => r.caminho === '/notificacoes';
  await abrir('/notificacoes');
  await waitFor(() => expect(screen.getByText('Voce esta offline')).toBeOnTheScreen());

  semRede = null;
  await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));
  await waitFor(() => expect(screen.getByTestId('notificacoes')).toBeOnTheScreen());
});

test('notificacoes: falha ao marcar todas mantem as nao lidas e avisa', async () => {
  await entrar();
  await abrir('/notificacoes');
  await waitFor(() => expect(screen.getByTestId('notificacoes')).toBeOnTheScreen());

  semRede = (r) => r.caminho === '/notificacoes/lidas';
  await fireEvent.press(screen.getByRole('button', { name: 'Marcar todas como lidas' }));
  await waitFor(() => expect(screen.getByText('Voce esta offline')).toBeOnTheScreen());
  expect(screen.getByText('Marcar todas como lidas')).toBeOnTheScreen();
});

test('post aberto sem rede: erro com tentar de novo', async () => {
  await entrar();
  semRede = (r) => r.caminho === '/postagens/1';
  await abrir('/post/1');
  await waitFor(() => expect(screen.getByText('Nao foi possivel carregar')).toBeOnTheScreen());

  semRede = null;
  await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));
  await waitFor(() => expect(screen.getByText('Post')).toBeOnTheScreen());
  await waitFor(() => expect(screen.queryByText('Nao foi possivel carregar')).toBeNull());
});

test('perfil sem rede: estado offline e tentar de novo', async () => {
  await entrar();
  semRede = caminhoComeca('/usuarios/brunolima');
  await abrir('/usuario/brunolima');
  await waitFor(() => expect(screen.getByText('Voce esta offline')).toBeOnTheScreen());

  semRede = null;
  await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));
  await waitFor(() => expect(screen.getByText('@brunolima')).toBeOnTheScreen());
});

test('comentarios sem rede: erro na conversa do post e tentar de novo', async () => {
  await entrar();
  const [post] = (await api.posts.listarFeed()).posts.filter((p) => p.comentarios > 5);
  semRede = (r) => r.caminho === `/postagens/${post.id}/comentarios`;
  await abrir(`/post/${post.id}`);
  await waitFor(() =>
    expect(screen.getByText('Nao foi possivel conectar. Verifique sua internet.')).toBeOnTheScreen(),
  );

  semRede = null;
  await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));
  await waitFor(() => expect(screen.getAllByText(/Muito bom!/).length).toBeGreaterThan(0));
});
