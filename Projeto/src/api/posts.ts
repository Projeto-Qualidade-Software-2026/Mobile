import { requisitar } from './cliente';
import type { MetaPaginacao, Post } from './tipos';

export interface PaginaPosts {
  posts: Post[];
  proximoCursor: string | null;
}

export async function listarFeed(cursor?: string | null, limite = 10): Promise<PaginaPosts> {
  const { dados, meta } = await requisitar<Post[], MetaPaginacao>({
    metodo: 'GET',
    caminho: '/posts',
    query: { cursor: cursor ?? undefined, limite },
  });
  return { posts: dados, proximoCursor: meta.proximoCursor };
}
