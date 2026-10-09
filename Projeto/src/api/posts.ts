import { requisitar } from './cliente';
import type { EstadoCurtida, MetaPaginacao, NovaPostagem, Post } from './tipos';

// Limite de POST /postagens; acima disso o servidor responde 422 dados_invalidos.
export const LIMITE_CONTEUDO = 280;

export const CODIGOS_POSTAGEM = {
  reprovado: 'conteudo_reprovado',
  moderacaoIndisponivel: 'moderacao_indisponivel',
  dadosInvalidos: 'dados_invalidos',
} as const;

export interface PaginaPosts {
  posts: Post[];
  proximoCursor: string | null;
}

// Postagens dos amigos aceitos e as proprias, mais recentes primeiro.
// Sem cursor = primeira pagina. limite: padrao 20, maximo 50 (o servidor limita).
export async function listarFeed(cursor?: string | null, limite = 20): Promise<PaginaPosts> {
  const { dados, meta } = await requisitar<Post[], MetaPaginacao>({
    metodo: 'GET',
    caminho: '/feed',
    query: { cursor: cursor ?? undefined, limite },
  });
  return { posts: dados, proximoCursor: meta.proximo_cursor };
}

type OuvintePostagem = (post: Post) => void;
const ouvintesPostagemCriada = new Set<OuvintePostagem>();

// Avisa quem estiver ouvindo (o feed) que uma postagem foi aprovada e gravada.
export function aoPostagemCriada(ouvinte: OuvintePostagem): () => void {
  ouvintesPostagemCriada.add(ouvinte);
  return () => ouvintesPostagemCriada.delete(ouvinte);
}

// Passa pela moderacao antes de gravar. Reprovado (422), moderacao fora (503) e
// dados invalidos (422) chegam como ApiErro com o codigo de CODIGOS_POSTAGEM.
export async function criarPostagem(conteudo: string, imagem?: string | null): Promise<Post> {
  const corpo: NovaPostagem = imagem ? { conteudo, imagem } : { conteudo };
  const { dados } = await requisitar<Post>({ metodo: 'POST', caminho: '/postagens', corpo });
  ouvintesPostagemCriada.forEach((ouvinte) => ouvinte(dados));
  return dados;
}

// PUT e DELETE sao idempotentes: clique duplo ou reenvio nao distorcem a contagem.
export async function curtir(postId: number): Promise<EstadoCurtida> {
  const { dados } = await requisitar<EstadoCurtida>({
    metodo: 'PUT',
    caminho: `/postagens/${postId}/curtida`,
  });
  return dados;
}

export async function descurtir(postId: number): Promise<EstadoCurtida> {
  const { dados } = await requisitar<EstadoCurtida>({
    metodo: 'DELETE',
    caminho: `/postagens/${postId}/curtida`,
  });
  return dados;
}
