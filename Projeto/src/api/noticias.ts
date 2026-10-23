import { ehEnvelope, requisitar } from './cliente';
import type { MetaPaginacao, Noticia, RespostaSucesso } from './tipos';

// PENDENTE: rota definida pelo mobile (nao ha contrato nem rota no back). Respondida
// pelo mock (simulada) mesmo com EXPO_PUBLIC_API_URL definida.

export interface PaginaNoticias {
  noticias: Noticia[];
  proximoCursor: string | null;
}

// Noticias da universidade, mais recentes primeiro, paginadas por cursor.
export async function listar(cursor?: string | null, limite = 10): Promise<PaginaNoticias> {
  const { dados, meta } = await requisitar<RespostaSucesso<Noticia[], MetaPaginacao>>(
    {
      metodo: 'GET',
      caminho: '/noticias',
      query: { cursor: cursor ?? undefined, limite },
      simulada: true,
    },
    ehEnvelope,
  );
  return { noticias: dados, proximoCursor: meta.proximo_cursor };
}
