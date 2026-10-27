import { router } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { ApiErro, api } from '@/api';
import { definirTransporte } from '@/api/cliente';
import { SENHA_MOCK } from '@/api/mock/dados';
import { configurarMock, transporteMock } from '@/api/mock/transporte-mock';
import type { Requisicao, RespostaBruta } from '@/api/transporte';

jest.setTimeout(30_000);

// Comecar uma conversa pelo perfil do amigo (GET /conversas/com/{id}) e a atualizacao das
// telas sempre que elas voltam a aparecer (useFocusEffect). O mock guarda estado entre os
// testes deste arquivo: o de amigo sem conversa vem antes dos que dependem da lista.

let interceptar: ((requisicao: Requisicao) => RespostaBruta | null) | null;
const chamadas: Requisicao[] = [];

beforeEach(async () => {
  configurarMock({ atrasoMs: 0, taxaFalha: 0 });
  interceptar = null;
  chamadas.length = 0;
  definirTransporte(async (requisicao) => {
    chamadas.push(requisicao);
    return interceptar?.(requisicao) ?? transporteMock(requisicao);
  });
  await api.auth.sair();
});

const entrarComo = (email: string) => api.auth.entrar({ login: email, senha: SENHA_MOCK });

async function capturarErro(promessa: Promise<unknown>): Promise<ApiErro> {
  try {
    await promessa;
  } catch (erro) {
    if (erro instanceof ApiErro) return erro;
    throw erro;
  }
  throw new Error('era esperado um ApiErro');
}

describe('api: abrirCom', () => {
  test('amigo que ja conversa: devolve a conversa existente', async () => {
    await entrarComo('ana@teste.com');
    const conversa = await api.conversas.abrirCom(2);

    expect(conversa).toMatchObject({ id: 1, participante: { usuario: 'brunolima' } });
    expect(conversa.ultima_mensagem).not.toBeNull();
  });

  test('amigo sem conversa: abre uma vazia, que so aparece na lista depois da primeira mensagem', async () => {
    // Bruno e Elisa viram amigos (o mock so tem conversa entre Ana e os outros tres).
    await entrarComo('bruno@teste.com');
    const solicitacao = await api.amizades.enviarSolicitacao(5);
    await entrarComo('elisa@teste.com');
    await api.amizades.aceitar(solicitacao.id);

    await entrarComo('bruno@teste.com');
    const vazia = await api.conversas.abrirCom(5);
    expect(vazia).toMatchObject({ participante: { usuario: 'elisaprado' }, ultima_mensagem: null, nao_lidas: 0 });
    expect((await api.conversas.listar()).map((c) => c.participante.usuario)).not.toContain('elisaprado');
    expect(await api.conversas.listarMensagens(vazia.id)).toMatchObject({ mensagens: [], proximoCursor: null });

    await api.conversas.enviar(vazia.id, 'Oi, Elisa!');
    const lista = await api.conversas.listar();
    expect(lista[0]).toMatchObject({ id: vazia.id, participante: { usuario: 'elisaprado' }, ultima_mensagem: { conteudo: 'Oi, Elisa!', de_mim: true } });

    // Abrir de novo devolve a mesma conversa, nao cria outra.
    expect((await api.conversas.abrirCom(5)).id).toBe(vazia.id);
  });

  test('so entre amigos: pendente e si mesmo (403) e usuario inexistente (404)', async () => {
    await entrarComo('ana@teste.com');

    expect(await capturarErro(api.conversas.abrirCom(4))).toMatchObject({ status: 403, codigo: 'acesso_negado' });
    expect(await capturarErro(api.conversas.abrirCom(1))).toMatchObject({ status: 403, codigo: 'acesso_negado' });
    expect(await capturarErro(api.conversas.abrirCom(999))).toMatchObject({ status: 404, codigo: 'conversa_nao_encontrada' });
  });
});

async function entrarNoApp(email: string) {
  const app = renderRouter('./src/app');
  await app;
  await waitFor(() => expect(screen.getByPlaceholderText('E-mail ou usuario')).toBeOnTheScreen());
  await fireEvent.changeText(screen.getByPlaceholderText('E-mail ou usuario'), email);
  await fireEvent.changeText(screen.getByPlaceholderText('Senha'), SENHA_MOCK);
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
  await waitFor(() => expect(screen.getByLabelText('Perfil')).toBeOnTheScreen());
  // So o getPathname: devolver o "app" (um thenable) de uma funcao async o resolveria de novo.
  return { getPathname: app.getPathname };
}

describe('botao Mensagem', () => {
  test('no perfil de um amigo abre a conversa com ele', async () => {
    const app = await entrarNoApp('ana@teste.com');
    await act(async () => router.push('/usuario/brunolima'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Mensagem' })).toBeOnTheScreen());

    await fireEvent.press(screen.getByRole('button', { name: 'Mensagem' }));

    await waitFor(() => expect(app.getPathname()).toBe('/conversa/1'));
    expect(chamadas.some((c) => c.caminho === '/conversas/com/2')).toBe(true);
  });

  test('quem nao e amigo nao tem o botao', async () => {
    await entrarNoApp('ana@teste.com');
    await act(async () => router.push('/usuario/elisaprado'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Adicionar amigo' })).toBeOnTheScreen());

    expect(screen.queryByRole('button', { name: 'Mensagem' })).toBeNull();
  });

  test('se o back recusar, o erro aparece no perfil e a tela nao muda', async () => {
    const app = await entrarNoApp('ana@teste.com');
    await act(async () => router.push('/usuario/brunolima'));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Mensagem' })).toBeOnTheScreen());
    interceptar = (r) => (r.caminho === '/conversas/com/2'
      ? { status: 403, corpo: { erro: { codigo: 'acesso_negado', mensagem: 'Voce so pode enviar mensagens para seus amigos.' } } }
      : null);

    await fireEvent.press(screen.getByRole('button', { name: 'Mensagem' }));

    await waitFor(() => expect(screen.getByText('Voce so pode enviar mensagens para seus amigos.')).toBeOnTheScreen());
    expect(app.getPathname()).toBe('/usuario/brunolima');
  });

  test('na lista de amigos do proprio perfil abre a conversa; falha mostra o erro', async () => {
    const app = await entrarNoApp('ana@teste.com');
    await fireEvent.press(screen.getByLabelText('Perfil'));
    await waitFor(() => expect(screen.getByLabelText('Enviar mensagem para Bruno Lima')).toBeOnTheScreen());

    interceptar = (r) => (r.caminho === '/conversas/com/2'
      ? { status: 404, corpo: { erro: { codigo: 'conversa_nao_encontrada', mensagem: 'Usuario nao encontrado.' } } }
      : null);
    await fireEvent.press(screen.getByLabelText('Enviar mensagem para Bruno Lima'));
    await waitFor(() => expect(screen.getByText('Usuario nao encontrado.')).toBeOnTheScreen());

    interceptar = null;
    await fireEvent.press(screen.getByLabelText('Enviar mensagem para Bruno Lima'));
    await waitFor(() => expect(app.getPathname()).toBe('/conversa/1'));
  });

  test('o perfil nao tem mais o botao "Buscar pessoas pelo @"', async () => {
    await entrarNoApp('ana@teste.com');
    await fireEvent.press(screen.getByLabelText('Perfil'));
    await waitFor(() => expect(screen.getByText('Amigos')).toBeOnTheScreen());

    expect(screen.queryByRole('button', { name: 'Buscar pessoas pelo @' })).toBeNull();
  });
});

describe('atualiza ao voltar para a tela (useFocusEffect)', () => {
  const pedidos = (caminho: string) => chamadas.filter((c) => c.metodo === 'GET' && c.caminho === caminho).length;

  test('o feed busca de novo ao voltar das notificacoes, sem mostrar o spinner', async () => {
    const app = await entrarNoApp('ana@teste.com');
    await waitFor(() => expect(pedidos('/feed')).toBe(1));

    await act(async () => router.push('/notificacoes'));
    await waitFor(() => expect(app.getPathname()).toBe('/notificacoes'));
    await waitFor(() => expect(pedidos('/notificacoes')).toBeGreaterThanOrEqual(1));

    await act(async () => router.back());
    await waitFor(() => expect(app.getPathname()).toBe('/'));
    await waitFor(() => expect(pedidos('/feed')).toBeGreaterThanOrEqual(2));
  });

  test('as notificacoes buscam de novo ao voltar de outra tela', async () => {
    const app = await entrarNoApp('ana@teste.com');
    await act(async () => router.push('/notificacoes'));
    await waitFor(() => expect(pedidos('/notificacoes')).toBeGreaterThanOrEqual(1));
    const antes = pedidos('/notificacoes');

    await act(async () => router.push('/usuario/brunolima'));
    await waitFor(() => expect(app.getPathname()).toBe('/usuario/brunolima'));
    await act(async () => router.back());
    await waitFor(() => expect(app.getPathname()).toBe('/notificacoes'));

    await waitFor(() => expect(pedidos('/notificacoes')).toBeGreaterThan(antes));
  });

  test('o perfil e a conversa buscam de novo ao voltar', async () => {
    const app = await entrarNoApp('ana@teste.com');
    await act(async () => router.push('/conversa/1'));
    await waitFor(() => expect(pedidos('/conversas/1/mensagens')).toBe(1));
    await act(async () => router.push('/usuario/brunolima'));
    await waitFor(() => expect(pedidos('/usuarios/brunolima')).toBeGreaterThanOrEqual(1));
    const perfilAntes = pedidos('/usuarios/brunolima');

    await act(async () => router.back());
    await waitFor(() => expect(app.getPathname()).toBe('/conversa/1'));
    await waitFor(() => expect(pedidos('/conversas/1/mensagens')).toBeGreaterThanOrEqual(2));

    await act(async () => router.push('/usuario/brunolima'));
    await waitFor(() => expect(pedidos('/usuarios/brunolima')).toBeGreaterThan(perfilAntes));
  });
});

describe('aba Mensagens lista os amigos sem conversa', () => {
  // Diego conversa so com a Ana; vira amigo da Elisa (que nao fala com ninguem) antes dos testes.
  beforeEach(async () => {
    await entrarComo('diego@teste.com');
    if ((await api.amizades.listar()).length === 0) {
      const solicitacao = await api.amizades.enviarSolicitacao(5);
      await entrarComo('elisa@teste.com');
      await api.amizades.aceitar(solicitacao.id);
    }
    await api.auth.sair();
  });

  async function abrirMensagensComoDiego() {
    const app = renderRouter('./src/app');
    await app;
    await waitFor(() => expect(screen.getByPlaceholderText('E-mail ou usuario')).toBeOnTheScreen());
    await fireEvent.changeText(screen.getByPlaceholderText('E-mail ou usuario'), 'diego@teste.com');
    await fireEvent.changeText(screen.getByPlaceholderText('Senha'), SENHA_MOCK);
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(screen.getByLabelText(/^Mensagens/)).toBeOnTheScreen());
    await fireEvent.press(screen.getByLabelText(/^Mensagens/));
    await waitFor(() => expect(screen.getByTestId('conversas')).toBeOnTheScreen());
    return { getPathname: app.getPathname };
  }

  test('mostra o amigo abaixo das conversas e abre a conversa ao tocar', async () => {
    const app = await abrirMensagensComoDiego();

    await waitFor(() => expect(screen.getByText('Iniciar uma conversa')).toBeOnTheScreen());
    expect(screen.getByLabelText(/^Conversa com Ana Souza/)).toBeOnTheScreen();
    // Quem ja tem conversa nao se repete entre os amigos.
    expect(screen.queryByLabelText('Enviar mensagem para Ana Souza')).toBeNull();
    expect(screen.getByText('@elisaprado · Docente')).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Enviar mensagem para Elisa Prado'));

    await waitFor(() => expect(app.getPathname()).toMatch(/^\/conversa\/\d+$/));
    expect(chamadas.some((c) => c.caminho === '/conversas/com/5')).toBe(true);
  });

  test('se nao der para abrir, a faixa explica e a lista continua', async () => {
    const app = await abrirMensagensComoDiego();
    await waitFor(() => expect(screen.getByLabelText('Enviar mensagem para Elisa Prado')).toBeOnTheScreen());
    interceptar = (r) => (r.caminho === '/conversas/com/5'
      ? { status: 403, corpo: { erro: { codigo: 'acesso_negado', mensagem: 'Voce so pode enviar mensagens para seus amigos.' } } }
      : null);

    await fireEvent.press(screen.getByLabelText('Enviar mensagem para Elisa Prado'));

    await waitFor(() => expect(screen.getByText('Voce so pode enviar mensagens para seus amigos.')).toBeOnTheScreen());
    expect(app.getPathname()).toBe('/mensagens');
    expect(screen.getByLabelText('Enviar mensagem para Elisa Prado')).toBeOnTheScreen();
  });

  test('se a lista de amigos falhar, as conversas continuam aparecendo', async () => {
    interceptar = (r) => (r.caminho === '/amizades' ? { status: 500, corpo: { mensagem: 'Erro' } } : null);
    await abrirMensagensComoDiego();

    await waitFor(() => expect(screen.getByLabelText(/^Conversa com Ana Souza/)).toBeOnTheScreen());
    expect(screen.queryByText('Iniciar uma conversa')).toBeNull();
  });
});
