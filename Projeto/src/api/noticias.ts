import { requisitar } from './cliente';
import type { MetaPaginacao, Noticia } from './tipos';

// PENDENTE: rota definida pelo mobile (nao ha contrato do PMO). Alinhar com o back.

export interface PaginaNoticias {
  noticias: Noticia[];
  proximoCursor: string | null;
}

// Noticias da universidade, mais recentes primeiro, paginadas por cursor.
export async function listar(cursor?: string | null, limite = 10): Promise<PaginaNoticias> {
  const { dados, meta } = await requisitar<Noticia[], MetaPaginacao>({
    metodo: 'GET',
    caminho: '/noticias',
    query: { cursor: cursor ?? undefined, limite },
  });
  return { noticias: dados, proximoCursor: meta.proximo_cursor };
}
