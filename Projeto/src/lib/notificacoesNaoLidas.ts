import { api } from '@/api';
import { criarContador } from '@/lib/contador';

// Total de notificacoes nao lidas, compartilhado entre o sino do topo e a tela de notificacoes.
const contador = criarContador(() => api.notificacoes.contarNaoLidas());

export const definirNotificacoesNaoLidas = contador.definir;
export const atualizarNotificacoesNaoLidas = contador.atualizar;
export const useNotificacoesNaoLidas = contador.useValor;
