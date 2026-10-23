import { api } from '@/api';
import { criarContador } from '@/lib/contador';

// Total de mensagens nao lidas, compartilhado entre a barra de abas, a lista de
// conversas e a conversa aberta.
const contador = criarContador(() => api.conversas.contarNaoLidas());

export const definirNaoLidas = contador.definir;
export const atualizarNaoLidas = contador.atualizar;
export const useNaoLidas = contador.useValor;
