import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Platform } from 'react-native';

import { definirTransporte } from '@/api/cliente';
import { configurarMock, transporteMock } from '@/api/mock/transporte-mock';
import { limparToken, salvarToken } from '@/api/token';

jest.setTimeout(30_000);

const TOKEN_VALIDO = 'mock.1.9999999999999';

beforeEach(async () => {
  configurarMock({ atrasoMs: 0, taxaFalha: 0 });
  definirTransporte(transporteMock);
  await limparToken();
});

afterEach(() => {
  jest.useRealTimers();
});

describe('token na web', () => {
  const osOriginal = Platform.OS;

  // O ambiente de teste e o do app nativo, sem localStorage: simula o do navegador.
  beforeEach(() => {
    const itens = new Map<string, string>();
    Object.defineProperty(window, 'localStorage', {
      configurable: true,
      value: {
        getItem: (chave: string) => itens.get(chave) ?? null,
        setItem: (chave: string, valor: string) => itens.set(chave, valor),
        removeItem: (chave: string) => itens.delete(chave),
      },
    });
  });

  afterEach(() => {
    Platform.OS = osOriginal;
    delete (window as { localStorage?: Storage }).localStorage;
  });

  // Carrega um token.ts novo, como se a pagina tivesse sido atualizada.
  function recarregarPagina(): typeof import('@/api/token') {
    let modulo!: typeof import('@/api/token');
    jest.isolateModules(() => {
      modulo = require('@/api/token');
    });
    return modulo;
  }

  test('sobrevive a atualizar a pagina', async () => {
    Platform.OS = 'web';

    await recarregarPagina().salvarToken(TOKEN_VALIDO);
    expect(await recarregarPagina().obterToken()).toBe(TOKEN_VALIDO);

    await recarregarPagina().limparToken();
    expect(await recarregarPagina().obterToken()).toBeNull();
  });
});

describe('abertura do app com sessao salva', () => {
  test('sem rede nao manda para o login; tentar de novo entra no feed', async () => {
    await salvarToken(TOKEN_VALIDO);
    definirTransporte(() => Promise.reject(new TypeError('Network request failed')));

    const app = renderRouter('./src/app');
    await app;
    await waitFor(() => expect(screen.getByText('Nao foi possivel conectar')).toBeOnTheScreen());
    expect(screen.queryByPlaceholderText('E-mail ou usuario')).toBeNull();

    definirTransporte(transporteMock);
    await fireEvent.press(screen.getByRole('button', { name: 'Tentar novamente' }));
    await waitFor(() => expect(screen.getAllByText(/Ana Souza/).length).toBeGreaterThan(0));
    expect(app.getPathname()).toBe('/');
  });

  test('"Entrar com outra conta" apaga a sessao e abre o login', async () => {
    await salvarToken(TOKEN_VALIDO);
    definirTransporte(() => Promise.reject(new TypeError('Network request failed')));

    await renderRouter('./src/app');
    await waitFor(() => expect(screen.getByText('Nao foi possivel conectar')).toBeOnTheScreen());

    await fireEvent.press(screen.getByRole('button', { name: 'Entrar com outra conta' }));
    await waitFor(() => expect(screen.getByPlaceholderText('E-mail ou usuario')).toBeOnTheScreen());
  });

  test('token recusado (401) continua levando para o login', async () => {
    await salvarToken('mock.1.1');

    await renderRouter('./src/app');
    await waitFor(() => expect(screen.getByPlaceholderText('E-mail ou usuario')).toBeOnTheScreen());
  });
});
