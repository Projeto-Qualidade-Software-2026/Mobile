import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import { Alert } from 'react-native';

import { api } from '@/api';
import { definirTransporte } from '@/api/cliente';
import { amizades, SENHA_MOCK } from '@/api/mock/dados';
import { configurarMock, transporteMock } from '@/api/mock/transporte-mock';

// Telas ligadas as rotas reais do back: cadastro (POST /register), perfil (GET/PUT /perfil)
// e amizades. Rodam contra o mock, que responde no mesmo formato do Laravel.
// (Era o perfil-test da develop; o perfil-test atual cobre o perfil do prototipo. A edicao
// de nome/@ passou para a folha "Editar perfil", com os mesmos PUT /perfil.)

jest.setTimeout(30_000);

beforeEach(async () => {
  configurarMock({ atrasoMs: 0, taxaFalha: 0 });
  definirTransporte(transporteMock);
  await api.auth.sair();
});

afterEach(() => {
  jest.useRealTimers();
});

async function abrirApp() {
  const app = renderRouter('./src/app');
  await app;
  await waitFor(() => expect(screen.getByPlaceholderText('E-mail ou usuario')).toBeOnTheScreen());
  return { getPathname: app.getPathname };
}

async function entrarEAbrirPerfil(login: string) {
  await fireEvent.changeText(screen.getByPlaceholderText('E-mail ou usuario'), login);
  await fireEvent.changeText(screen.getByPlaceholderText('Senha'), SENHA_MOCK);
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
  await waitFor(() => expect(screen.getByLabelText('Perfil')).toBeOnTheScreen());
  await fireEvent.press(screen.getByLabelText('Perfil'));
  await waitFor(() => expect(screen.getByText('Amigos')).toBeOnTheScreen());
}

describe('cadastro', () => {
  test('cria a conta e entra direto no app', async () => {
    const app = await abrirApp();
    await fireEvent.press(screen.getByText('Ainda nao tem conta? Criar conta'));

    await fireEvent.changeText(screen.getByPlaceholderText('Nome'), 'Gustavo Gestor');
    await fireEvent.changeText(screen.getByPlaceholderText('Usuario (ex.: pedro123)'), 'gustavo');
    await fireEvent.changeText(screen.getByPlaceholderText('E-mail'), 'gustavo@tpost.com');
    await fireEvent.changeText(screen.getByPlaceholderText('Senha (minimo 8 caracteres)'), 'SenhaTeste123!');
    await fireEvent.changeText(screen.getByPlaceholderText('Confirmar senha'), 'SenhaTeste123!');
    await fireEvent.press(screen.getByRole('button', { name: 'Criar conta' }));

    await waitFor(() => expect(app.getPathname()).toBe('/'));
    expect(await api.usuarios.buscarEu()).toMatchObject({ identificador_publico: 'gustavo' });
  });

  test('mostra o erro de validacao do back e continua na tela', async () => {
    const app = await abrirApp();
    await fireEvent.press(screen.getByText('Ainda nao tem conta? Criar conta'));

    await fireEvent.changeText(screen.getByPlaceholderText('Nome'), 'Outra Ana');
    await fireEvent.changeText(screen.getByPlaceholderText('Usuario (ex.: pedro123)'), 'anasouza');
    await fireEvent.changeText(screen.getByPlaceholderText('E-mail'), 'outra@tpost.com');
    await fireEvent.changeText(screen.getByPlaceholderText('Senha (minimo 8 caracteres)'), 'SenhaTeste123!');
    await fireEvent.changeText(screen.getByPlaceholderText('Confirmar senha'), 'SenhaTeste123!');
    await fireEvent.press(screen.getByRole('button', { name: 'Criar conta' }));

    await waitFor(() =>
      expect(screen.getByText('Este identificador público já está em uso.')).toBeOnTheScreen(),
    );
    expect(app.getPathname()).toBe('/login');
  });

  test('alterna de volta para o login', async () => {
    await abrirApp();
    await fireEvent.press(screen.getByText('Ainda nao tem conta? Criar conta'));
    await fireEvent.press(screen.getByText('Ja tem conta? Entrar'));

    expect(screen.getByPlaceholderText('E-mail ou usuario')).toBeOnTheScreen();
  });
});

describe('perfil', () => {
  test('mostra os dados do usuario, o ID e os amigos', async () => {
    await abrirApp();
    await entrarEAbrirPerfil('bruno@teste.com');

    // O nome aparece no cabecalho do perfil e nos posts dele.
    expect(screen.getAllByText('Bruno Lima').length).toBeGreaterThan(0);
    expect(screen.getByText('@brunolima')).toBeOnTheScreen();
    expect(screen.getAllByText('1 amigo').length).toBeGreaterThan(0);
    expect(screen.getByText(/Ana Souza @anasouza/)).toBeOnTheScreen();
  });

  test('edita nome e identificador pelo PUT /perfil', async () => {
    await abrirApp();
    await entrarEAbrirPerfil('bruno@teste.com');

    await fireEvent.press(screen.getByRole('button', { name: 'Editar perfil' }));
    await fireEvent.changeText(await screen.findByLabelText('Nome completo'), 'Bruno Front');
    await fireEvent.press(screen.getByRole('button', { name: 'Salvar' }));

    // A folha fecha e o perfil ja mostra o nome novo, que veio do PUT /perfil.
    await waitFor(() => expect(screen.queryByLabelText('Nome completo')).toBeNull());
    await waitFor(() => expect(screen.getAllByText('Bruno Front').length).toBeGreaterThan(0));
    expect(await api.usuarios.buscarEu()).toMatchObject({ nome: 'Bruno Front' });

    // Devolve o nome: o mock guarda estado entre os testes.
    await api.usuarios.atualizarPerfil({ nome: 'Bruno Lima' });
  });

  test('cancelar a edicao nao salva nada', async () => {
    await abrirApp();
    await entrarEAbrirPerfil('bruno@teste.com');

    await fireEvent.press(screen.getByRole('button', { name: 'Editar perfil' }));
    await fireEvent.changeText(await screen.findByLabelText('Nome completo'), 'Nao salvar');
    await fireEvent.press(screen.getByRole('button', { name: 'Fechar' }));

    await waitFor(() => expect(screen.queryByLabelText('Nome completo')).toBeNull());
    expect(screen.getAllByText('Bruno Lima').length).toBeGreaterThan(0);
    expect(screen.queryByText('Nao salvar')).toBeNull();
  });

  test('o perfil nao tem campo de ID nem botao de busca: novos amigos se acham pela aba Explorar', async () => {
    await abrirApp();
    await entrarEAbrirPerfil('bruno@teste.com');

    expect(screen.queryByPlaceholderText('ID do usuario')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Buscar pessoas pelo @' })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Buscar pessoas' }));
    await fireEvent.changeText(await screen.findByLabelText('Buscar pessoas pelo @ ou nome'), '@carla');

    // A Carla nao tem relacao com o Bruno: o resultado mostra "Adicionar amigo".
    await waitFor(() => expect(screen.getByLabelText('Ver perfil de Carla Mendes')).toBeOnTheScreen());
    await fireEvent.press(screen.getByRole('button', { name: 'Adicionar amigo' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Cancelar' })).toBeOnTheScreen());

    // Devolve o estado: o mock guarda as amizades entre os testes.
    const [enviada] = await api.amizades.solicitacoesEnviadas();
    await api.amizades.remover(enviada.id);
  });

  test('recusa a solicitacao recebida', async () => {
    await abrirApp();
    await entrarEAbrirPerfil('ana@teste.com');
    await waitFor(() => expect(screen.getByText('Solicitacoes recebidas')).toBeOnTheScreen());
    const [recebida] = await api.amizades.solicitacoesRecebidas();

    await fireEvent.press(screen.getByRole('button', { name: 'Recusar Carla Mendes' }));

    await waitFor(() => expect(screen.getByText('Solicitacao recusada.')).toBeOnTheScreen());
    expect(screen.queryByText('Solicitacoes recebidas')).toBeNull();
    // Devolve a solicitacao para os outros testes (o mock guarda estado).
    amizades.push(recebida);
  });

  test('cancela a solicitacao enviada', async () => {
    await abrirApp();
    await entrarEAbrirPerfil('ana@teste.com');
    await waitFor(() => expect(screen.getByText('Solicitacoes enviadas')).toBeOnTheScreen());
    const [enviada] = await api.amizades.solicitacoesEnviadas();

    await fireEvent.press(screen.getByRole('button', { name: 'Cancelar solicitacao para Diego Rocha' }));

    await waitFor(() => expect(screen.getByText('Solicitacao cancelada.')).toBeOnTheScreen());
    expect(screen.queryByText('Solicitacoes enviadas')).toBeNull();
    amizades.push(enviada);
  });

  test('desfaz a amizade depois de confirmar', async () => {
    // O alerta de confirmacao responde "Desfazer".
    jest.spyOn(Alert, 'alert').mockImplementation((_titulo, _texto, botoes) => botoes?.[1]?.onPress?.());
    await abrirApp();
    await entrarEAbrirPerfil('bruno@teste.com');
    const [amizade] = await api.amizades.listar();

    await fireEvent.press(screen.getByRole('button', { name: 'Desfazer amizade com Ana Souza' }));

    await waitFor(() => expect(screen.getByText('Amizade desfeita.')).toBeOnTheScreen());
    expect(screen.getByText('Nenhum amigo ainda.')).toBeOnTheScreen();
    amizades.push(amizade);
    jest.restoreAllMocks();
  });

  test('aceita a solicitacao recebida e o solicitante vira amigo', async () => {
    await abrirApp();
    await entrarEAbrirPerfil('ana@teste.com');
    await waitFor(() => expect(screen.getByText('Solicitacoes recebidas')).toBeOnTheScreen());

    await fireEvent.press(screen.getByRole('button', { name: 'Aceitar Carla Mendes' }));

    await waitFor(() => expect(screen.getByText('Solicitacao aceita.')).toBeOnTheScreen());
    expect(screen.queryByText('Solicitacoes recebidas')).toBeNull();
    expect(screen.getByText(/Carla Mendes @carlamendes/)).toBeOnTheScreen();
  });

  test('sair volta para o login', async () => {
    const app = await abrirApp();
    await entrarEAbrirPerfil('bruno@teste.com');

    await fireEvent.press(screen.getByRole('button', { name: 'Sair' }));

    await waitFor(() => expect(app.getPathname()).toBe('/login'));
  });
});
