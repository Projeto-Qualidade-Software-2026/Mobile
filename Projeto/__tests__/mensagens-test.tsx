import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { ApiErro, api, type Mensagem } from '@/api';
import { definirTransporte } from '@/api/cliente';
import { EMAIL_TOKEN_CURTO, SENHA_MOCK } from '@/api/mock/dados';
import { configurarMock, transporteMock } from '@/api/mock/transporte-mock';
import type { Requisicao, RespostaBruta } from '@/api/transporte';

jest.setTimeout(30_000);

// O mock guarda estado entre os testes deste arquivo: os que so leem vem antes
// dos que marcam como lida ou enviam mensagens.

let interceptar: ((requisicao: Requisicao) => Promise<RespostaBruta> | null) | null;

beforeEach(async () => {
  configurarMock({ atrasoMs: 0, taxaFalha: 0 });
  interceptar = null;
  definirTransporte(async (requisicao) => interceptar?.(requisicao) ?? transporteMock(requisicao));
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

const entrarComo = (email: string) => api.auth.entrar({ login: email, senha: SENHA_MOCK });

describe('api de conversas (leitura)', () => {
  test('lista as conversas da mais recente para a mais antiga, com nao lidas', async () => {
    await entrarComo('ana@teste.com');
    const conversas = await api.conversas.listar();

    expect(conversas.map((c) => c.participante.usuario)).toEqual([
      'brunolima',
      'carlamendes',
      'diegorocha',
    ]);
    expect(conversas[0]).toMatchObject({
      nao_lidas: 2,
      ultima_mensagem: { conteudo: 'Leva o livro de calculo!', de_mim: false },
    });
    expect(await api.conversas.contarNaoLidas()).toBe(2);
  });

  test('mensagens vem das mais novas para as antigas, paginadas por cursor', async () => {
    await entrarComo('ana@teste.com');
    const todas: Mensagem[] = [];
    let cursor: string | null = null;
    do {
      const pagina = await api.conversas.listarMensagens(1, cursor);
      expect(pagina.mensagens.length).toBeLessThanOrEqual(30);
      todas.push(...pagina.mensagens);
      cursor = pagina.proximoCursor;
    } while (cursor);

    expect(todas.length).toBeGreaterThan(30);
    expect(new Set(todas.map((m) => m.id)).size).toBe(todas.length);
    const datas = todas.map((m) => m.criado_em);
    expect(datas).toEqual([...datas].sort().reverse());
    expect(todas[0]).toMatchObject({ conteudo: 'Leva o livro de calculo!', de_mim: false });
  });

  test('quem nao participa nao enxerga a conversa (404)', async () => {
    await entrarComo('bruno@teste.com');
    const erro = await capturarErro(api.conversas.buscar(3));
    expect(erro).toMatchObject({ codigo: 'conversa_nao_encontrada', status: 404 });
  });

  test('mensagem sem texto e sem foto vira dados_invalidos', async () => {
    await entrarComo('ana@teste.com');
    const erro = await capturarErro(api.conversas.enviar(2, '   '));
    expect(erro).toMatchObject({ codigo: 'dados_invalidos', status: 422 });
  });
});

describe('telas de mensagens', () => {
  async function entrarNoApp() {
    await renderRouter('./src/app');
    await waitFor(() => expect(screen.getByPlaceholderText('E-mail ou usuario')).toBeOnTheScreen());
    await fireEvent.changeText(screen.getByPlaceholderText('E-mail ou usuario'), 'ana@teste.com');
    await fireEvent.changeText(screen.getByPlaceholderText('Senha'), SENHA_MOCK);
    await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
    await waitFor(() => expect(screen.getByTestId('feed')).toBeOnTheScreen());
  }

  async function abrirConversaComBruno() {
    await fireEvent.press(screen.getByLabelText(/^Mensagens/));
    await waitFor(() => expect(screen.getByTestId('conversas')).toBeOnTheScreen());
    await fireEvent.press(screen.getByLabelText(/^Conversa com Bruno Lima/));
    await waitFor(() => expect(screen.getByText('Leva o livro de calculo!')).toBeOnTheScreen());
  }

  test('aba mostra as nao lidas; abrir a conversa marca como lida', async () => {
    await entrarNoApp();
    await waitFor(() =>
      expect(screen.getByLabelText('Mensagens, 2 nao lidas')).toBeOnTheScreen(),
    );

    await fireEvent.press(screen.getByLabelText('Mensagens, 2 nao lidas'));
    await waitFor(() =>
      expect(screen.getByLabelText('Conversa com Bruno Lima, 2 nao lidas')).toBeOnTheScreen(),
    );
    expect(screen.getByText('Leva o livro de calculo!')).toBeOnTheScreen();

    await fireEvent.press(screen.getByLabelText('Conversa com Bruno Lima, 2 nao lidas'));
    await waitFor(() => expect(screen.getByText('@brunolima')).toBeOnTheScreen());

    // De volta a lista: a conversa e a aba ja nao tem nao lidas.
    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
    await waitFor(() =>
      expect(screen.getByLabelText('Conversa com Bruno Lima')).toBeOnTheScreen(),
    );
    await waitFor(() => expect(screen.getByLabelText('Mensagens')).toBeOnTheScreen());
  });

  test('enviar mostra o balao na hora e confirma com o servidor', async () => {
    await entrarNoApp();
    await abrirConversaComBruno();

    await fireEvent.changeText(screen.getByPlaceholderText('Escreva uma mensagem...'), 'Combinado!');
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar mensagem' }));

    await waitFor(() => expect(screen.getByText('Combinado!')).toBeOnTheScreen());
    expect(screen.getByPlaceholderText('Escreva uma mensagem...')).toHaveDisplayValue('');
    const { mensagens } = await api.conversas.listarMensagens(1);
    expect(mensagens[0]).toMatchObject({ conteudo: 'Combinado!', de_mim: true });
  });

  test('falha no envio mantem a mensagem e permite reenviar', async () => {
    await entrarNoApp();
    await abrirConversaComBruno();

    interceptar = (requisicao) =>
      requisicao.metodo === 'POST' && requisicao.caminho === '/conversas/1/mensagens'
        ? Promise.reject(new TypeError('Network request failed'))
        : null;
    await fireEvent.changeText(screen.getByPlaceholderText('Escreva uma mensagem...'), 'Chegou?');
    await fireEvent.press(screen.getByRole('button', { name: 'Enviar mensagem' }));
    await waitFor(() =>
      expect(screen.getByText('Nao enviada. Toque para reenviar.')).toBeOnTheScreen(),
    );

    interceptar = null;
    await fireEvent.press(screen.getByText('Chegou?'));
    await waitFor(() => expect(screen.queryByText('Nao enviada. Toque para reenviar.')).toBeNull());
    const { mensagens } = await api.conversas.listarMensagens(1);
    expect(mensagens[0]).toMatchObject({ conteudo: 'Chegou?', de_mim: true });
  });
});

describe('api de conversas (escrita)', () => {
  test('o outro participante ve a mensagem como nao lida e como dele', async () => {
    await entrarComo('ana@teste.com');
    const enviada = await api.conversas.enviar(2, 'Oi Carla!');
    expect(enviada).toMatchObject({ conteudo: 'Oi Carla!', de_mim: true });

    // A Carla do mock entra com o e-mail do token curto.
    await entrarComo(EMAIL_TOKEN_CURTO);
    const conversa = (await api.conversas.listar()).find((c) => c.id === 2);
    expect(conversa).toMatchObject({
      nao_lidas: 1,
      ultima_mensagem: { conteudo: 'Oi Carla!', de_mim: false },
    });

    await api.conversas.marcarLida(2);
    expect((await api.conversas.buscar(2)).nao_lidas).toBe(0);
  });
});
