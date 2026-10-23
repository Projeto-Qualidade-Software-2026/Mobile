import { fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';

import { api } from '@/api';
import { definirTransporte } from '@/api/cliente';
import { SENHA_MOCK } from '@/api/mock/dados';
import { configurarMock, transporteMock } from '@/api/mock/transporte-mock';

jest.setTimeout(30_000);

// O mock guarda estado entre os testes deste arquivo: a ordem importa. Tocar na
// curtida marca uma como lida (de 2 para 1); depois "Marcar todas" zera.

beforeEach(async () => {
  configurarMock({ atrasoMs: 0, taxaFalha: 0 });
  definirTransporte(transporteMock);
  await api.auth.sair();
});

afterEach(() => {
  jest.useRealTimers();
});

async function entrarComo(email: string) {
  await renderRouter('./src/app');
  await waitFor(() => expect(screen.getByPlaceholderText('E-mail ou usuario')).toBeOnTheScreen());
  await fireEvent.changeText(screen.getByPlaceholderText('E-mail ou usuario'), email);
  await fireEvent.changeText(screen.getByPlaceholderText('Senha'), SENHA_MOCK);
  await fireEvent.press(screen.getByRole('button', { name: 'Entrar' }));
  await waitFor(() => expect(screen.getByTestId('feed')).toBeOnTheScreen());
}

describe('api de notificacoes', () => {
  test('lista as do usuario, mais recentes primeiro, e conta as nao lidas', async () => {
    await api.auth.entrar({ login: 'ana@teste.com', senha: SENHA_MOCK });
    const { notificacoes, proximoCursor } = await api.notificacoes.listar();

    expect(notificacoes.map((n) => n.tipo)).toEqual(['curtida', 'comentario', 'seguir', 'mencao']);
    expect(notificacoes[0]).toMatchObject({
      usuario: { usuario: 'brunolima' },
      texto: 'curtiu sua publicacao.',
      lida: false,
    });
    expect(proximoCursor).toBeNull();
    expect(await api.notificacoes.contarNaoLidas()).toBe(2);
  });

  test('cada usuario so ve as proprias', async () => {
    await api.auth.entrar({ login: 'bruno@teste.com', senha: SENHA_MOCK });
    expect((await api.notificacoes.listar()).notificacoes).toEqual([]);
    expect(await api.notificacoes.contarNaoLidas()).toBe(0);
  });
});

describe('tela de notificacoes', () => {
  test('sem notificacoes mostra o estado vazio', async () => {
    await entrarComo('bruno@teste.com');
    await fireEvent.press(screen.getByRole('button', { name: 'Notificacoes' }));
    await waitFor(() => expect(screen.getByText('Nenhuma notificacao')).toBeOnTheScreen());
    expect(screen.queryByText('Marcar todas como lidas')).toBeNull();
  });

  test('tocar numa curtida abre o post (buscado no servidor) e marca como lida', async () => {
    await entrarComo('ana@teste.com');
    const { notificacoes } = await api.notificacoes.listar();
    const curtida = notificacoes.find((n) => n.tipo === 'curtida')!;
    const post = await api.posts.buscar(curtida.post_id!);

    await fireEvent.press(
      await screen.findByRole('button', { name: 'Notificacoes, 2 nao lidas' }),
    );
    await fireEvent.press(
      await screen.findByLabelText('Bruno Lima curtiu sua publicacao., nao lida'),
    );

    await waitFor(() => expect(screen.getByText('Post')).toBeOnTheScreen());
    await waitFor(() => expect(screen.getByText(post.conteudo)).toBeOnTheScreen());
    expect(await api.notificacoes.contarNaoLidas()).toBe(1);
  });

  test('tocar em "seguir" abre o perfil de quem seguiu', async () => {
    await entrarComo('ana@teste.com');
    await fireEvent.press(await screen.findByRole('button', { name: 'Notificacoes, 1 nao lida' }));
    await fireEvent.press(await screen.findByLabelText('Elisa Prado comecou a seguir voce.'));

    await waitFor(() => expect(screen.getByText('@elisaprado')).toBeOnTheScreen());
  });

  test('o sino mostra as nao lidas; marcar todas zera a tela e o sino', async () => {
    await entrarComo('ana@teste.com');
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Notificacoes, 1 nao lida' })).toBeOnTheScreen(),
    );

    await fireEvent.press(screen.getByRole('button', { name: 'Notificacoes, 1 nao lida' }));
    await waitFor(() =>
      expect(
        screen.getByLabelText('Diego Rocha comentou: "Parabens, Ana! Excelente trabalho.", nao lida'),
      ).toBeOnTheScreen(),
    );
    expect(screen.getByLabelText('Bruno Lima curtiu sua publicacao.')).toBeOnTheScreen();

    await fireEvent.press(screen.getByRole('button', { name: 'Marcar todas como lidas' }));
    await waitFor(() =>
      expect(
        screen.getByLabelText('Diego Rocha comentou: "Parabens, Ana! Excelente trabalho."'),
      ).toBeOnTheScreen(),
    );
    expect(screen.queryByText('Marcar todas como lidas')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Voltar' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'Notificacoes' })).toBeOnTheScreen(),
    );
    expect(await api.notificacoes.contarNaoLidas()).toBe(0);
  });
});
