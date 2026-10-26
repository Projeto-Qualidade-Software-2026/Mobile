import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { api } from '@/api';
import { definirTransporte } from '@/api/cliente';
import { SENHA_MOCK } from '@/api/mock/dados';
import { configurarMock, transporteMock } from '@/api/mock/transporte-mock';
import type { Requisicao, RespostaBruta } from '@/api/transporte';

jest.setTimeout(30_000);

// Repassa ao mock, mas deixa o teste decidir como /feed responde.
let feed: ((requisicao: Requisicao) => Promise<RespostaBruta>) | null;
const chamadasFeed: Requisicao[] = [];

beforeEach(async () => {
  configurarMock({ atrasoMs: 0, taxaFalha: 0 });
  feed = null;
  chamadasFeed.length = 0;
  definirTransporte(async (requisicao) => {
    if (requisicao.caminho === '/feed') {
      chamadasFeed.push(requisicao);
      if (feed) return feed(requisicao);
    }
    return transporteMock(requisicao);
  });
  await api.auth.sair();
});

afterEach(() => {
  jest.useRealTimers();
});

const semRede = () => Promise.reject(new TypeError('Network request failed'));

async function entrarNoFeed() {
  await renderRouter('./src/app');
  await waitFor(() => expect(screen.getByPlaceholderText('E-mail ou usuario')).toBeOnTheScreen());
  await fireEvent.changeText(screen.getByPlaceholderText('E-mail ou usuario'), 'ana@teste.com');
  await fireEvent.changeText(screen.getByPlaceholderText('Senha'), SENHA_MOCK);
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
}

async function puxarParaAtualizar() {
  await fireEvent(screen.getByTestId('feed'), 'refresh');
}

test('mostra postagens com tempo relativo e contagens formatadas no cliente', async () => {
  feed = async () => ({
    status: 200,
    corpo: {
      dados: [
        {
          id: 88,
          autor: { id: 12, nome: 'Ana Paula', usuario: 'anapaula', avatar_url: null },
          conteudo: 'texto do post',
          criado_em: new Date(Date.now() - 2 * 60 * 60_000).toISOString(),
          curtidas: 3201,
          comentarios: 97,
          curtido_por_mim: false,
        },
      ],
      meta: { proximo_cursor: null },
    },
  });
  await entrarNoFeed();

  await waitFor(() => expect(screen.getByText('texto do post')).toBeOnTheScreen());
  expect(screen.getByText(/@anapaula\s+2h/)).toBeOnTheScreen();
  expect(screen.getByLabelText('3,2 mil curtidas')).toBeOnTheScreen();
  expect(screen.getByLabelText('97 comentarios')).toBeOnTheScreen();
});

test('primeira pagina vazia mostra o estado de feed vazio', async () => {
  feed = async () => ({ status: 200, corpo: { dados: [], meta: { proximo_cursor: null } } });
  await entrarNoFeed();

  await waitFor(() => expect(screen.getByText('Seu feed esta vazio')).toBeOnTheScreen());
});

test('sem conexao na abertura mostra o estado offline e tenta de novo', async () => {
  feed = semRede;
  await entrarNoFeed();

  await waitFor(() => expect(screen.getByText('Voce esta offline')).toBeOnTheScreen());

  feed = null;
  await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));
  await waitFor(() => expect(screen.getAllByText(/Ana Souza/).length).toBeGreaterThan(0));
  expect(screen.queryByText('Voce esta offline')).toBeNull();
});

test('rolagem infinita envia o proximo_cursor recebido', async () => {
  // Paginas de 4: o feed da Ana (so dela e dos amigos aceitos) tem 10 posts.
  feed = (requisicao) => transporteMock({ ...requisicao, query: { ...requisicao.query, limite: 4 } });
  await entrarNoFeed();
  await waitFor(() => expect(chamadasFeed).toHaveLength(1));
  const primeira = await api.posts.listarFeed();

  await fireEvent(screen.getByTestId('feed'), 'endReached');

  await waitFor(() => expect(chamadasFeed.length).toBeGreaterThanOrEqual(3));
  expect(chamadasFeed[chamadasFeed.length - 1].query?.cursor).toBe(primeira.proximoCursor);
});

test('puxar para atualizar refaz a primeira pagina sem cursor', async () => {
  await entrarNoFeed();
  await waitFor(() => expect(screen.getAllByText(/Ana Souza/).length).toBeGreaterThan(0));

  await puxarParaAtualizar();

  await waitFor(() => expect(chamadasFeed).toHaveLength(2));
  expect(chamadasFeed[1].query?.cursor).toBeUndefined();
});

test('atualizar sem conexao mantem as postagens e avisa que esta offline', async () => {
  await entrarNoFeed();
  await waitFor(() => expect(screen.getAllByText(/Ana Souza/).length).toBeGreaterThan(0));

  feed = semRede;
  await puxarParaAtualizar();

  await waitFor(() => expect(screen.getByText('Voce esta offline')).toBeOnTheScreen());
  expect(screen.getAllByText(/Ana Souza/).length).toBeGreaterThan(0);
});

test('card mostra o selo do curso do autor ao lado do nome; sem curso, sem selo', async () => {
  const base = {
    criado_em: new Date().toISOString(),
    curtidas: 0,
    comentarios: 0,
    curtido_por_mim: false,
  };
  feed = async () => ({
    status: 200,
    corpo: {
      dados: [
        {
          ...base,
          id: 1,
          conteudo: 'post da Carla',
          autor: { id: 3, nome: 'Carla Mendes', usuario: 'carlamendes', avatar_url: null, curso: 'Medicina' },
        },
        {
          ...base,
          id: 2,
          conteudo: 'post sem curso',
          autor: { id: 9, nome: 'Sem Curso', usuario: 'semcurso', avatar_url: null },
        },
      ],
      meta: { proximo_cursor: null },
    },
  });
  await entrarNoFeed();

  await waitFor(() => expect(screen.getByText('post da Carla')).toBeOnTheScreen());
  expect(screen.getByLabelText('Curso: Medicina')).toBeOnTheScreen();
  expect(screen.queryAllByLabelText(/^Curso: /)).toHaveLength(1);
});
