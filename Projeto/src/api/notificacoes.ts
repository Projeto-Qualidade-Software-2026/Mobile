import { ehEnvelope, requisitar } from './cliente';
import type { MetaPaginacao, Notificacao, RespostaSucesso } from './tipos';

// PENDENTE: rotas definidas pelo mobile (nao ha contrato nem rota no back). Respondidas
// pelo mock (simuladas) mesmo com EXPO_PUBLIC_API_URL definida.

export interface PaginaNotificacoes {
  notificacoes: Notificacao[];
  proximoCursor: string | null;
}

// Notificacoes de quem esta logado, mais recentes primeiro, paginadas por cursor.
export async function listar(cursor?: string | null, limite = 20): Promise<PaginaNotificacoes> {
  const { dados, meta } = await requisitar<RespostaSucesso<Notificacao[], MetaPaginacao>>(
    {
      metodo: 'GET',
      caminho: '/notificacoes',
      query: { cursor: cursor ?? undefined, limite },
      simulada: true,
    },
    ehEnvelope,
  );
  return { notificacoes: dados, proximoCursor: meta.proximo_cursor };
}

// Total de nao lidas, para o contador do sino.
export async function contarNaoLidas(): Promise<number> {
  const { dados } = await requisitar<RespostaSucesso<{ total: number }>>(
    { metodo: 'GET', caminho: '/notificacoes/nao-lidas', simulada: true },
    ehEnvelope,
  );
  return dados.total;
}

// Ao tocar numa notificacao. Idempotente.
export async function marcarLida(id: number): Promise<void> {
  await requisitar<RespostaSucesso<{ lida: boolean }>>(
    { metodo: 'PUT', caminho: `/notificacoes/${id}/lida`, simulada: true },
    ehEnvelope,
  );
}

// "Marcar todas como lidas". Idempotente.
export async function marcarTodasLidas(): Promise<void> {
  await requisitar<RespostaSucesso<{ nao_lidas: number }>>(
    { metodo: 'PUT', caminho: '/notificacoes/lidas', simulada: true },
    ehEnvelope,
  );
}
