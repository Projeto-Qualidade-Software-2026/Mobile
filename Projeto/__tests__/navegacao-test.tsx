import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { api } from '@/api';
import { definirTransporte } from '@/api/cliente';
import { SENHA_MOCK } from '@/api/mock/dados';
import { configurarMock, transporteMock } from '@/api/mock/transporte-mock';

// O primeiro render carrega o router inteiro e passa facil dos 5s padrao.
jest.setTimeout(30_000);

beforeEach(async () => {
  configurarMock({ atrasoMs: 0, taxaFalha: 0 });
  definirTransporte(transporteMock);
  await api.auth.sair();
});

// renderRouter liga fake timers por conta propria.
afterEach(() => {
  jest.useRealTimers();
});

// No RNTL 14 o render e assincrono; o renderRouter devolve a promessa com os helpers anexados.
// Retornar a promessa direto de uma funcao async perderia os helpers, por isso so getPathname.
async function abrirApp() {
  const app = renderRouter('./src/app');
  await app;
  await waitFor(() => expect(screen.getByPlaceholderText('E-mail')).toBeOnTheScreen());
  return { getPathname: app.getPathname };
}

async function fazerLogin() {
  await fireEvent.changeText(screen.getByPlaceholderText('E-mail'), 'ana@teste.com');
  await fireEvent.changeText(screen.getByPlaceholderText('Senha'), SENHA_MOCK);
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
  await waitFor(() => expect(screen.getAllByText(/Ana Souza/).length).toBeGreaterThan(0));
}

test('sem sessao abre o login; apos entrar mostra o feed', async () => {
  const app = await abrirApp();
  expect(app.getPathname()).toBe('/login');

  await fazerLogin();
  expect(app.getPathname()).toBe('/');
});

test('401 em qualquer rota protegida volta para o login', async () => {
  const app = await abrirApp();
  await fazerLogin();

  definirTransporte(async () => ({
    status: 401,
    corpo: { erro: { codigo: 'TOKEN_EXPIRADO', mensagem: 'Sua sessao expirou.' } },
  }));
  await act(async () => {
    await expect(api.posts.listarFeed()).rejects.toThrow();
  });

  await waitFor(() => expect(screen.getByPlaceholderText('E-mail')).toBeOnTheScreen());
  expect(app.getPathname()).toBe('/login');
});
