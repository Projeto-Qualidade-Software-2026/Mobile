import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { ApiErro, api } from '@/api';
import { definirTransporte } from '@/api/cliente';
import { SENHA_MOCK } from '@/api/mock/dados';
import { configurarMock, transporteMock } from '@/api/mock/transporte-mock';
import type { Requisicao } from '@/api/transporte';

jest.setTimeout(30_000);

jest.mock('expo-image-picker', () => ({
  launchImageLibraryAsync: jest.fn(async () => ({
    canceled: false,
    assets: [{ uri: 'file:///nova-foto.jpg', type: 'image' }],
  })),
}));

// O mock guarda estado entre os testes deste arquivo: cada teste edita um usuario diferente.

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

async function capturarErro(promessa: Promise<unknown>): Promise<ApiErro> {
  try {
    await promessa;
  } catch (erro) {
    if (erro instanceof ApiErro) return erro;
    throw erro;
  }
  throw new Error('era esperado um ApiErro');
}

describe('api de edicao de perfil', () => {
  test('extras (curso, ano, bio, foto) vao para /usuarios/me; a foto sobe antes por /midias', async () => {
    await api.auth.entrar({ login: 'diego@teste.com', senha: SENHA_MOCK });

    const perfil = await api.usuarios.atualizarExtrasPerfil(
      { curso: 'Direito', ano: '1o Ano', bio: 'Calouro!' },
      { tipo: 'imagem', uri: 'file:///diego.jpg' },
    );

    expect(perfil).toMatchObject({
      nome: 'Diego Rocha',
      curso: 'Direito',
      ano: '1o Ano',
      bio: 'Calouro!',
      avatar_url: 'file:///diego.jpg',
      amizade: 'eu_mesmo',
    });
    const upload = chamadas.findIndex((c) => c.caminho === '/midias');
    const salvar = chamadas.findIndex((c) => c.metodo === 'PUT' && c.caminho === '/usuarios/me');
    expect(upload).toBeGreaterThan(-1);
    expect(upload).toBeLessThan(salvar);
    expect(await api.usuarios.buscarPerfil('diegorocha')).toMatchObject({ curso: 'Direito' });
  });

  test('bio acima do limite vira dados_invalidos e nada muda', async () => {
    await api.auth.entrar({ login: 'bruno@teste.com', senha: SENHA_MOCK });
    const erro = await capturarErro(
      api.usuarios.atualizarExtrasPerfil({ curso: null, ano: null, bio: 'x'.repeat(161) }),
    );
    expect(erro).toMatchObject({ codigo: 'dados_invalidos', status: 422 });
    expect(await api.usuarios.buscarPerfil('brunolima')).toMatchObject({ bio: 'Dev front-end.' });
  });

  test('nome e @ vao pelo PUT /perfil do back; @ em uso e recusado', async () => {
    await api.auth.entrar({ login: 'elisa@teste.com', senha: SENHA_MOCK });
    const erro = await capturarErro(
      api.usuarios.atualizarPerfil({ identificador_publico: 'anasouza' }),
    );
    expect(erro).toMatchObject({ status: 422 });
    expect(await api.usuarios.atualizarPerfil({ nome: 'Elisa P. Prado' })).toMatchObject({
      nome: 'Elisa P. Prado',
      identificador_publico: 'elisaprado',
    });
  });
});

describe('folha Editar perfil', () => {
  async function abrirEdicao() {
    await renderRouter('./src/app');
    await waitFor(() => expect(screen.getByPlaceholderText('E-mail ou usuario')).toBeOnTheScreen());
    await fireEvent.changeText(screen.getByPlaceholderText('E-mail ou usuario'), 'ana@teste.com');
    await fireEvent.changeText(screen.getByPlaceholderText('Senha'), SENHA_MOCK);
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(screen.getByTestId('feed')).toBeOnTheScreen());

    await fireEvent.press(screen.getByRole('button', { name: 'Meu perfil' }));
    await fireEvent.press(await screen.findByRole('button', { name: 'Editar perfil' }));
    await waitFor(() => expect(screen.getByLabelText('Nome completo')).toBeOnTheScreen());
  }

  test('vem preenchida e salvar sem nome fica bloqueado', async () => {
    await abrirEdicao();
    expect(screen.getByLabelText('Nome completo')).toHaveDisplayValue('Ana Souza');
    expect(screen.getByLabelText('Curso')).toHaveDisplayValue('Direito');
    expect(screen.getByLabelText('Ano / Periodo')).toHaveDisplayValue('4o Ano');
    expect(screen.getByLabelText('Bio')).toHaveDisplayValue('Designer e fotografa nas horas vagas.');

    await fireEvent.changeText(screen.getByLabelText('Nome completo'), '   ');
    expect(screen.getByRole('button', { name: 'Salvar' })).toBeDisabled();
  });

  test('salvar fecha a folha e o perfil mostra os dados novos na hora', async () => {
    await abrirEdicao();
    await fireEvent.press(screen.getByRole('button', { name: 'Alterar foto' }));
    await waitFor(() => expect(screen.getByLabelText('Foto nova')).toBeOnTheScreen());

    await fireEvent.changeText(screen.getByLabelText('Nome completo'), 'Ana Souza Lima');
    await fireEvent.changeText(screen.getByLabelText('Bio'), 'Agora no 5o ano!');
    await fireEvent.changeText(screen.getByLabelText('Ano / Periodo'), '5o Ano');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(screen.queryByLabelText('Nome completo')).toBeNull());
    await waitFor(() => expect(screen.getByText('Agora no 5o ano!')).toBeOnTheScreen());
    expect(screen.getAllByText('Ana Souza Lima').length).toBeGreaterThan(0);
    expect(screen.getByText('5o Ano')).toBeOnTheScreen();
    expect(await api.usuarios.buscarPerfil('anasouza')).toMatchObject({
      avatar_url: 'file:///nova-foto.jpg',
    });
  });
});
