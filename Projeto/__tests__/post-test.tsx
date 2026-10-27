import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { api } from '@/api';
import { definirTransporte } from '@/api/cliente';
import { SENHA_MOCK } from '@/api/mock/dados';
import { configurarMock, transporteMock } from '@/api/mock/transporte-mock';
import type { Requisicao } from '@/api/transporte';

jest.setTimeout(30_000);

const autor = {
  id: 2,
  nome: 'Bruno Lima',
  usuario: 'brunolima',
  avatar_url: null,
  curso: 'Engenharia Civil',
};
const post = {
  id: 88,
  autor,
  conteudo: 'texto do post',
  criado_em: new Date(2026, 8, 4, 14, 32).toISOString(),
  curtidas: 3201,
  comentarios: 1,
  curtido_por_mim: false,
};
const comentario = {
  id: 401,
  autor,
  conteudo: 'Primeiro comentario',
  criado_em: new Date(2026, 8, 4, 15, 2).toISOString(),
};

const chamadas: Requisicao[] = [];
// Estado do "servidor": o feed recarrega ao voltar para a aba e precisa ver curtidas e comentarios.
const servidor = { curtidas: 3201, curtido: false, comentarios: 1 };

beforeEach(async () => {
  configurarMock({ atrasoMs: 0, taxaFalha: 0 });
  chamadas.length = 0;
  Object.assign(servidor, { curtidas: 3201, curtido: false, comentarios: 1 });
  // Feed com um post so; curtida e comentarios respondem como o servidor.
  definirTransporte(async (requisicao) => {
    chamadas.push(requisicao);
    const { caminho, metodo } = requisicao;
    if (caminho === '/feed') {
      const atual = { ...post, curtidas: servidor.curtidas, curtido_por_mim: servidor.curtido, comentarios: servidor.comentarios };
      return { status: 200, corpo: { dados: [atual], meta: { proximo_cursor: null } } };
    }
    if (caminho === '/postagens/88' && metodo === 'GET') {
      const atual = { ...post, curtidas: servidor.curtidas, curtido_por_mim: servidor.curtido, comentarios: servidor.comentarios };
      return { status: 200, corpo: { dados: atual } };
    }
    if (caminho === '/postagens/88/curtida') {
      Object.assign(servidor, { curtidas: 3202, curtido: true });
      return { status: 200, corpo: { dados: { curtidas: 3202, curtido_por_mim: true } } };
    }
    if (caminho === '/postagens/88/comentarios' && metodo === 'GET') {
      return { status: 200, corpo: { dados: [comentario], meta: { proximo_cursor: null } } };
    }
    if (caminho === '/postagens/88/comentarios' && metodo === 'POST') {
      const novo = { ...comentario, id: 402, conteudo: 'Respondendo no post aberto' };
      servidor.comentarios += 1;
      return { status: 201, corpo: { dados: novo } };
    }
    return transporteMock(requisicao);
  });
  await api.auth.sair();
});

afterEach(() => {
  jest.useRealTimers();
});

async function entrarNoFeed() {
  const app = renderRouter('./src/app');
  await app;
  await waitFor(() => expect(screen.getByPlaceholderText('E-mail ou usuario')).toBeOnTheScreen());
  await fireEvent.changeText(screen.getByPlaceholderText('E-mail ou usuario'), 'ana@teste.com');
  await fireEvent.changeText(screen.getByPlaceholderText('Senha'), SENHA_MOCK);
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
  await waitFor(() => expect(screen.getByText('texto do post')).toBeOnTheScreen());
  return { getPathname: app.getPathname };
}

async function abrirPost() {
  const app = await entrarNoFeed();
  await fireEvent.press(screen.getByText('texto do post'));
  await waitFor(() => expect(app.getPathname()).toBe('/post/88'));
  await waitFor(() => expect(screen.getByText('Primeiro comentario')).toBeOnTheScreen());
  return app;
}

test('tocar no texto abre o post com data completa e a conversa abaixo', async () => {
  await abrirPost();

  expect(screen.getByText('Post')).toBeOnTheScreen();
  expect(screen.getByText('14:32 · 4 set 2026')).toBeOnTheScreen();
  // Selo do curso ao lado do autor, como no card.
  expect(screen.getAllByLabelText('Curso: Engenharia Civil').length).toBeGreaterThan(0);
  const pedido = chamadas.find((c) => c.caminho === '/postagens/88/comentarios');
  expect(pedido?.query).toMatchObject({ limite: 20 });
});

test('curtir no post aberto tambem curte no feed', async () => {
  await abrirPost();
  await fireEvent.press(screen.getByLabelText('3,2 mil curtidas'));
  await waitFor(() => expect(screen.getByLabelText('3,2 mil curtidas')).toBeSelected());

  await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
  await waitFor(() => expect(screen.queryByText('Primeiro comentario')).toBeNull());
  expect(screen.getByLabelText('3,2 mil curtidas')).toBeSelected();
});

test('comentar no post aberto soma no contador do feed', async () => {
  await abrirPost();
  await fireEvent.changeText(
    screen.getByPlaceholderText('Escreva um comentario...'),
    'Respondendo no post aberto',
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Enviar comentario' }));
  await waitFor(() => expect(screen.getByText('Respondendo no post aberto')).toBeOnTheScreen());
  expect(screen.getByLabelText('2 comentarios')).toBeOnTheScreen();

  await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
  await waitFor(() => expect(screen.getByLabelText('2 comentarios')).toBeOnTheScreen());
});

test('post inexistente (404) mostra nao encontrado', async () => {
  await entrarNoFeed();
  await act(async () => router.push('/post/999'));
  await waitFor(() => expect(screen.getByText('Post nao encontrado')).toBeOnTheScreen());
});

test('tocar na area livre do card (ex.: linha de curtir/comentar) tambem abre o post', async () => {
  const app = await entrarNoFeed();
  await fireEvent.press(screen.getByTestId('post-88'));
  await waitFor(() => expect(app.getPathname()).toBe('/post/88'));
});

test('os botoes do card mantem a propria acao: curtir nao abre o post', async () => {
  const app = await entrarNoFeed();
  await fireEvent.press(screen.getByLabelText('3,2 mil curtidas'));
  await waitFor(() => expect(screen.getByLabelText('3,2 mil curtidas')).toBeSelected());
  expect(app.getPathname()).toBe('/');
});
