import { requisitar } from './cliente';
import { enviarMidia, type ArquivoLocal } from './midias';
import type { Conversa, Mensagem, MetaPaginacao, NovaMensagem } from './tipos';

// PENDENTE: rotas definidas pelo mobile (nao ha contrato do PMO). Alinhar com o back.

// Limite de caracteres de uma mensagem; acima disso o servidor responde dados_invalidos.
export const LIMITE_MENSAGEM = 1000;

export interface PaginaMensagens {
  // Mais novas primeiro: a conversa abre no fim e rolar para cima traz as antigas.
  mensagens: Mensagem[];
  proximoCursor: string | null;
}

// Conversas de quem esta logado, a com mensagem mais recente primeiro.
export async function listar(): Promise<Conversa[]> {
  const { dados } = await requisitar<Conversa[]>({ metodo: 'GET', caminho: '/conversas' });
  return dados;
}

export async function buscar(id: number): Promise<Conversa> {
  const { dados } = await requisitar<Conversa>({ metodo: 'GET', caminho: `/conversas/${id}` });
  return dados;
}

// Total de mensagens nao lidas, para o contador da aba Mensagens.
export async function contarNaoLidas(): Promise<number> {
  const { dados } = await requisitar<{ total: number }>({
    metodo: 'GET',
    caminho: '/conversas/nao-lidas',
  });
  return dados.total;
}

export async function listarMensagens(
  id: number,
  cursor?: string | null,
  limite = 30,
): Promise<PaginaMensagens> {
  const { dados, meta } = await requisitar<Mensagem[], MetaPaginacao>({
    metodo: 'GET',
    caminho: `/conversas/${id}/mensagens`,
    query: { cursor: cursor ?? undefined, limite },
  });
  return { mensagens: dados, proximoCursor: meta.proximo_cursor };
}

// Com arquivo: sobe a midia primeiro e depois envia a mensagem apontando para ela.
export async function enviar(
  id: number,
  conteudo: string,
  arquivo?: ArquivoLocal | null,
): Promise<Mensagem> {
  const corpo: NovaMensagem = arquivo
    ? { conteudo, midia: await enviarMidia(arquivo) }
    : { conteudo };
  const { dados } = await requisitar<Mensagem>({
    metodo: 'POST',
    caminho: `/conversas/${id}/mensagens`,
    corpo,
  });
  return dados;
}

// Idempotente: marcar de novo uma conversa ja lida nao muda nada.
export async function marcarLida(id: number): Promise<void> {
  await requisitar<{ nao_lidas: number }>({ metodo: 'PUT', caminho: `/conversas/${id}/lida` });
}
