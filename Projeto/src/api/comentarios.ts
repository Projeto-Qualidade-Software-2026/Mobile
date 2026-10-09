import { requisitar } from './cliente';
import type { Comentario, MetaPaginacao, NovoComentario } from './tipos';

export interface PaginaComentarios {
  comentarios: Comentario[];
  proximoCursor: string | null;
}

// Ordem crescente por data (conversa, le-se de cima para baixo), ao contrario do feed.
export async function listar(
  postId: number,
  cursor?: string | null,
  limite = 20,
): Promise<PaginaComentarios> {
  const { dados, meta } = await requisitar<Comentario[], MetaPaginacao>({
    metodo: 'GET',
    caminho: `/postagens/${postId}/comentarios`,
    query: { cursor: cursor ?? undefined, limite },
  });
  return { comentarios: dados, proximoCursor: meta.proximo_cursor };
}

export async function criar(postId: number, conteudo: string): Promise<Comentario> {
  const { dados } = await requisitar<Comentario>({
    metodo: 'POST',
    caminho: `/postagens/${postId}/comentarios`,
    corpo: { conteudo } satisfies NovoComentario,
  });
  return dados;
}
