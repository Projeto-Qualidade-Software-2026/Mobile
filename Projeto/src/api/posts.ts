import { ehEnvelope, requisitar } from './cliente';
import { enviarMidia, type ArquivoLocal } from './midias';
import type {
  EstadoCurtida,
  MetaPaginacao,
  NovaPostagem,
  Post,
  RespostaSucesso,
} from './tipos';

// PENDENTE: o back ainda nao tem rotas de postagens (so o model Publicacao e a
// migration). Ate la, todas as chamadas daqui sao respondidas pelo mock
// (simulada: true), mesmo com EXPO_PUBLIC_API_URL definida.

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
  // Publicacoes de quem nao e amigo: a tela mostra "so para amigos".
  restrito?: boolean;
}

// Mantido aqui para quem ja importava de posts.
export { ehEnvelope };

// Postagens dos amigos aceitos e as proprias, mais recentes primeiro.
// Sem cursor = primeira pagina. limite: padrao 20, maximo 50 (o servidor limita).
export async function listarFeed(cursor?: string | null, limite = 20): Promise<PaginaPosts> {
  const { dados, meta } = await requisitar<RespostaSucesso<Post[], MetaPaginacao>>(
    {
      metodo: 'GET',
      caminho: '/feed',
      query: { cursor: cursor ?? undefined, limite },
      simulada: true,
    },
    ehEnvelope,
  );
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
// Com foto/video: o arquivo sobe primeiro e o post aponta para a url devolvida.
export async function criarPostagem(
  conteudo: string,
  arquivo?: ArquivoLocal | null,
): Promise<Post> {
  const corpo: NovaPostagem = arquivo
    ? { conteudo, midia: await enviarMidia(arquivo) }
    : { conteudo };
  const { dados } = await requisitar<RespostaSucesso<Post>>(
    { metodo: 'POST', caminho: '/postagens', corpo, simulada: true },
    ehEnvelope,
  );
  ouvintesPostagemCriada.forEach((ouvinte) => ouvinte(dados));
  return dados;
}

// PENDENTE: rota definida pelo mobile (nao ha no contrato). Usada pelo post aberto
// quando o post nao veio de uma lista (ex.: notificacao, pagina atualizada na web).
// 404 nao_encontrado vira ApiErro.
export async function buscar(postId: number): Promise<Post> {
  const { dados } = await requisitar<RespostaSucesso<Post>>(
    { metodo: 'GET', caminho: `/postagens/${postId}`, simulada: true },
    ehEnvelope,
  );
  return dados;
}

// So o autor apaga (403 acesso_negado para os outros). O back leva junto curtidas,
// comentarios e notificacoes do post.
export async function apagar(postId: number): Promise<void> {
  await requisitar<RespostaSucesso<{ apagado: boolean }>>(
    { metodo: 'DELETE', caminho: `/postagens/${postId}`, simulada: true },
    ehEnvelope,
  );
}

// PUT e DELETE sao idempotentes: clique duplo ou reenvio nao distorcem a contagem.
export async function curtir(postId: number): Promise<EstadoCurtida> {
  const { dados } = await requisitar<RespostaSucesso<EstadoCurtida>>(
    { metodo: 'PUT', caminho: `/postagens/${postId}/curtida`, simulada: true },
    ehEnvelope,
  );
  return dados;
}

export async function descurtir(postId: number): Promise<EstadoCurtida> {
  const { dados } = await requisitar<RespostaSucesso<EstadoCurtida>>(
    { metodo: 'DELETE', caminho: `/postagens/${postId}/curtida`, simulada: true },
    ehEnvelope,
  );
  return dados;
}
