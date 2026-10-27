import { ehEnvelope, requisitar } from './cliente';
import { enviarMidia, type ArquivoLocal } from './midias';
import type { Conversa, Mensagem, MetaPaginacao, NovaMensagem, RespostaSucesso } from './tipos';

// PENDENTE: rotas definidas pelo mobile (nao ha contrato nem rota no back). Respondidas
// pelo mock (simuladas) mesmo com EXPO_PUBLIC_API_URL definida.

// Limite de caracteres de uma mensagem; acima disso o servidor responde dados_invalidos.
export const LIMITE_MENSAGEM = 1000;

export interface PaginaMensagens {
  // Mais novas primeiro: a conversa abre no fim e rolar para cima traz as antigas.
  mensagens: Mensagem[];
  proximoCursor: string | null;
}

// Conversas de quem esta logado, a com mensagem mais recente primeiro.
export async function listar(): Promise<Conversa[]> {
  const { dados } = await requisitar<RespostaSucesso<Conversa[]>>(
    { metodo: 'GET', caminho: '/conversas', simulada: true },
    ehEnvelope,
  );
  return dados;
}

export async function buscar(id: number): Promise<Conversa> {
  const { dados } = await requisitar<RespostaSucesso<Conversa>>(
    { metodo: 'GET', caminho: `/conversas/${id}`, simulada: true },
    ehEnvelope,
  );
  return dados;
}

// Conversa com um amigo, para comecar uma nova (ainda sem mensagens) ou voltar a que ja
// existe. So entre amigos (403 acesso_negado para os outros). O id devolvido e o da rota
// /conversa/<id> do app.
export async function abrirCom(usuarioId: number): Promise<Conversa> {
  const { dados } = await requisitar<RespostaSucesso<Conversa>>(
    { metodo: 'GET', caminho: `/conversas/com/${usuarioId}`, simulada: true },
    ehEnvelope,
  );
  return dados;
}

// Total de mensagens nao lidas, para o contador da aba Mensagens.
export async function contarNaoLidas(): Promise<number> {
  const { dados } = await requisitar<RespostaSucesso<{ total: number }>>(
    { metodo: 'GET', caminho: '/conversas/nao-lidas', simulada: true },
    ehEnvelope,
  );
  return dados.total;
}

export async function listarMensagens(
  id: number,
  cursor?: string | null,
  limite = 30,
): Promise<PaginaMensagens> {
  const { dados, meta } = await requisitar<RespostaSucesso<Mensagem[], MetaPaginacao>>(
    {
      metodo: 'GET',
      caminho: `/conversas/${id}/mensagens`,
      query: { cursor: cursor ?? undefined, limite },
      simulada: true,
    },
    ehEnvelope,
  );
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
  const { dados } = await requisitar<RespostaSucesso<Mensagem>>(
    { metodo: 'POST', caminho: `/conversas/${id}/mensagens`, corpo, simulada: true },
    ehEnvelope,
  );
  return dados;
}

// Idempotente: marcar de novo uma conversa ja lida nao muda nada.
export async function marcarLida(id: number): Promise<void> {
  await requisitar<RespostaSucesso<{ nao_lidas: number }>>(
    { metodo: 'PUT', caminho: `/conversas/${id}/lida`, simulada: true },
    ehEnvelope,
  );
}
