import * as SecureStore from 'expo-secure-store';
import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { api } from '@/api';
import { definirTransporte } from '@/api/cliente';
import { SENHA_MOCK } from '@/api/mock/dados';
import { configurarMock, transporteMock } from '@/api/mock/transporte-mock';
import { coresClaras, coresEscuras } from '@/tema';

jest.setTimeout(30_000);

// Esquema que o "sistema" informa ao app em cada teste.
let mockEsquemaSistema: 'light' | 'dark' = 'light';
jest.mock('react-native/Libraries/Utilities/useColorScheme', () => ({
  __esModule: true,
  default: () => mockEsquemaSistema,
}));

const CHAVE = 'aparencia.tema';

beforeEach(async () => {
  configurarMock({ atrasoMs: 0, taxaFalha: 0 });
  definirTransporte(transporteMock);
  await api.auth.sair();
  await SecureStore.deleteItemAsync(CHAVE);
});

afterEach(() => {
  jest.useRealTimers();
});

async function abrirLogin() {
  await renderRouter('./src/app');
  await waitFor(() => expect(screen.getByPlaceholderText('E-mail ou usuario')).toBeOnTheScreen());
}

// O titulo "Entrar" do login (o primeiro; o segundo e o botao) usa a cor de texto do tema.
const tituloLogin = () => screen.getAllByText('Entrar')[0];

test('sem escolha do usuario, segue o tema do sistema', async () => {
  mockEsquemaSistema = 'dark';
  await abrirLogin();
  expect(tituloLogin()).toHaveStyle({ color: coresEscuras.texto });
});

test('a escolha salva vale mais que o sistema', async () => {
  mockEsquemaSistema = 'dark';
  await SecureStore.setItemAsync(CHAVE, 'claro');
  await abrirLogin();
  expect(tituloLogin()).toHaveStyle({ color: coresClaras.texto });
});

test('o botao do topo alterna o tema e guarda a escolha', async () => {
  mockEsquemaSistema = 'light';
  await abrirLogin();
  await fireEvent.changeText(screen.getByPlaceholderText('E-mail ou usuario'), 'ana@teste.com');
  await fireEvent.changeText(screen.getByPlaceholderText('Senha'), SENHA_MOCK);
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
  await waitFor(() => expect(screen.getAllByText('Ana Souza').length).toBeGreaterThan(0));
  expect(screen.getAllByText('Ana Souza')[0]).toHaveStyle({ color: coresClaras.texto });

  await fireEvent.press(screen.getByRole('button', { name: 'Ativar modo escuro' }));

  expect(screen.getAllByText('Ana Souza')[0]).toHaveStyle({ color: coresEscuras.texto });
  expect(screen.getByRole('button', { name: 'Ativar modo claro' })).toBeOnTheScreen();
  expect(await SecureStore.getItemAsync(CHAVE)).toBe('escuro');

  await fireEvent.press(screen.getByRole('button', { name: 'Ativar modo claro' }));
  expect(screen.getAllByText('Ana Souza')[0]).toHaveStyle({ color: coresClaras.texto });
  expect(await SecureStore.getItemAsync(CHAVE)).toBe('claro');
});

test('no tema escuro, os campos do login usam as cores do tema (placeholder nao fica preto)', async () => {
  mockEsquemaSistema = 'dark';
  await abrirLogin();

  for (const placeholder of ['E-mail ou usuario', 'Senha']) {
    const campo = screen.getByPlaceholderText(placeholder);
    expect(campo.props.placeholderTextColor).toBe(coresEscuras.textoSecundario);
    expect(campo).toHaveStyle({
      color: coresEscuras.texto,
      backgroundColor: coresEscuras.fundoComentario,
    });
  }
});
