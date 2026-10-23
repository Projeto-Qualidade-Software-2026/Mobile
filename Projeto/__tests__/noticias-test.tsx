import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { api, type Noticia } from '@/api';
import { definirTransporte } from '@/api/cliente';
import { SENHA_MOCK } from '@/api/mock/dados';
import { configurarMock, transporteMock } from '@/api/mock/transporte-mock';
import type { Requisicao, RespostaBruta } from '@/api/transporte';

jest.setTimeout(30_000);

const chamadas: Requisicao[] = [];
let interceptar: ((requisicao: Requisicao) => Promise<RespostaBruta> | null) | null;

beforeEach(async () => {
  configurarMock({ atrasoMs: 0, taxaFalha: 0 });
  chamadas.length = 0;
  interceptar = null;
  definirTransporte(async (requisicao) => {
    chamadas.push(requisicao);
    return interceptar?.(requisicao) ?? transporteMock(requisicao);
  });
  await api.auth.sair();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('api de noticias', () => {
  test('mais recentes primeiro, paginadas por cursor ate o fim', async () => {
    await api.auth.entrar({ login: 'ana@teste.com', senha: SENHA_MOCK });
    const todas: Noticia[] = [];
    let cursor: string | null = null;
    do {
      const pagina = await api.noticias.listar(cursor, 5);
      expect(pagina.noticias.length).toBeLessThanOrEqual(5);
      todas.push(...pagina.noticias);
      cursor = pagina.proximoCursor;
    } while (cursor);

    expect(todas.length).toBeGreaterThan(10);
    expect(new Set(todas.map((n) => n.id)).size).toBe(todas.length);
    const datas = todas.map((n) => n.publicado_em);
    expect(datas).toEqual([...datas].sort().reverse());
    expect(todas[0]).toMatchObject({
      categoria: 'Pesquisa',
      titulo: 'Toledo Prudente abre inscricoes para Iniciacao Cientifica 2026',
    });
  });
});

describe('tela de noticias', () => {
  async function abrirNoticias() {
    await renderRouter('./src/app');
    await waitFor(() => expect(screen.getByPlaceholderText('E-mail ou usuario')).toBeOnTheScreen());
    await fireEvent.changeText(screen.getByPlaceholderText('E-mail ou usuario'), 'ana@teste.com');
    await fireEvent.changeText(screen.getByPlaceholderText('Senha'), SENHA_MOCK);
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(screen.getByTestId('feed')).toBeOnTheScreen());
    await fireEvent.press(screen.getByLabelText('Noticias'));
  }

  test('mostra a mais recente em destaque e as demais em lista, com categoria e data', async () => {
    await abrirNoticias();

    await waitFor(() => expect(screen.getByText('Noticias da Toledo')).toBeOnTheScreen());
    expect(
      screen.getByLabelText('Destaque: Toledo Prudente abre inscricoes para Iniciacao Cientifica 2026'),
    ).toBeOnTheScreen();
    expect(screen.getByText('Semana Academica 2026 tera mais de 80 palestras e workshops')).toBeOnTheScreen();
    expect(screen.getAllByText('Eventos').length).toBeGreaterThan(0);
    expect(screen.getByText('01 Set 2026')).toBeOnTheScreen();
  });

  test('rolagem pede a proxima pagina com o cursor recebido', async () => {
    await abrirNoticias();
    await waitFor(() => expect(screen.getByTestId('noticias')).toBeOnTheScreen());

    const daTela = () => chamadas.filter((c) => c.caminho === '/noticias');
    expect(daTela()).toHaveLength(1);
    const { proximoCursor } = await api.noticias.listar();
    expect(proximoCursor).not.toBeNull();

    await fireEvent(screen.getByTestId('noticias'), 'endReached');
    await waitFor(() => expect(daTela().at(-1)?.query?.cursor).toBe(proximoCursor));
  });

  test('sem conexao mostra o estado offline e tenta de novo', async () => {
    interceptar = (requisicao) =>
      requisicao.caminho === '/noticias' ? Promise.reject(new TypeError('sem rede')) : null;
    await abrirNoticias();
    await waitFor(() => expect(screen.getByText('Voce esta offline')).toBeOnTheScreen());

    interceptar = null;
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));
    await waitFor(() => expect(screen.getByLabelText(/^Destaque: /)).toBeOnTheScreen());
  });
});
