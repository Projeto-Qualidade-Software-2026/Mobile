import { requisitar } from './cliente';
import { ehEnvelope } from './posts';
import type { Comentario, MetaPaginacao, NovoComentario, RespostaSucesso } from './tipos';

// PENDENTE: como as postagens, comentarios ainda nao existem no back e vem do mock.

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
  const { dados, meta } = await requisitar<RespostaSucesso<Comentario[], MetaPaginacao>>(
    {
      metodo: 'GET',
      caminho: `/postagens/${postId}/comentarios`,
      query: { cursor: cursor ?? undefined, limite },
      simulada: true,
    },
    ehEnvelope,
  );
  return { comentarios: dados, proximoCursor: meta.proximo_cursor };
}

export async function criar(postId: number, conteudo: string): Promise<Comentario> {
  const { dados } = await requisitar<RespostaSucesso<Comentario>>(
    {
      metodo: 'POST',
      caminho: `/postagens/${postId}/comentarios`,
      corpo: { conteudo } satisfies NovoComentario,
      simulada: true,
    },
    ehEnvelope,
  );
  return dados;
}
