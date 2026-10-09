import type { Query, Requisicao, RespostaBruta } from '../transporte';
import type { Comentario, CredenciaisLogin, NovaPostagem, NovoComentario, Post } from '../tipos';
import {
  EMAIL_TOKEN_CURTO,
  GATILHO_MODERACAO_INDISPONIVEL,
  PALAVRAS_REPROVADAS,
  SENHA_MOCK,
  autor,
  comentariosDe,
  posts,
  usuarios,
} from './dados';

// Simula o back: recebe a requisicao crua e devolve exatamente o envelope da API.

const MINUTO = 60_000;
const DIA = 24 * 60 * MINUTO;

function ok(dados: unknown, meta?: unknown, status = 200): RespostaBruta {
  return { status, corpo: { dados, meta } };
}

function erro(status: number, codigo: string, mensagem: string): RespostaBruta {
  return { status, corpo: { erro: { codigo, mensagem } } };
}

// Token no formato mock.<usuarioId>.<expiraEmMs>. O back real usara JWT.
function gerarToken(usuarioId: string, validadeMs: number): string {
  return `mock.${usuarioId}.${Date.now() + validadeMs}`;
}

type Autenticacao = { usuarioId: string } | { falha: RespostaBruta };

function autenticar(token: string | null | undefined): Autenticacao {
  if (!token) return { falha: erro(401, 'NAO_AUTENTICADO', 'Faca login para continuar.') };
  const [prefixo, usuarioId, expira] = token.split('.');
  if (prefixo !== 'mock' || !usuarios.some((u) => u.id === usuarioId)) {
    return { falha: erro(401, 'TOKEN_INVALIDO', 'Sessao invalida. Faca login novamente.') };
  }
  if (Number(expira) < Date.now()) {
    return { falha: erro(401, 'TOKEN_EXPIRADO', 'Sua sessao expirou. Faca login novamente.') };
  }
  return { usuarioId };
}

function comPost(id: string, tratar: (post: Post) => RespostaBruta): RespostaBruta {
  const post = posts.find((p) => p.id === Number(id));
  if (!post) return erro(404, 'nao_encontrado', 'Postagem nao encontrada.');
  return tratar(post);
}

interface Contexto {
  requisicao: Requisicao;
  params: Record<string, string>;
  query: Query;
  usuarioId: string;
}

interface Rota {
  metodo: Requisicao['metodo'];
  caminho: string;
  publica?: boolean;
  tratar: (contexto: Contexto) => RespostaBruta;
}

const rotas: Rota[] = [
  {
    metodo: 'POST',
    caminho: '/auth/login',
    publica: true,
    tratar: ({ requisicao }) => {
      const { email, senha } = (requisicao.corpo ?? {}) as Partial<CredenciaisLogin>;
      if (!email?.trim() || !senha) {
        return erro(422, 'VALIDACAO', 'Informe e-mail e senha.');
      }
      const usuario = usuarios.find((u) => u.email === email.trim().toLowerCase());
      if (!usuario || senha !== SENHA_MOCK) {
        return erro(401, 'CREDENCIAIS_INVALIDAS', 'E-mail ou senha incorretos.');
      }
      const validade = usuario.email === EMAIL_TOKEN_CURTO ? MINUTO : DIA;
      return ok({ token: gerarToken(usuario.id, validade), usuario });
    },
  },
  {
    metodo: 'GET',
    caminho: '/usuarios/me',
    tratar: ({ usuarioId }) => ok(usuarios.find((u) => u.id === usuarioId)),
  },
  {
    metodo: 'GET',
    caminho: '/feed',
    tratar: ({ query }) => {
      const limite = Math.min(Number(query.limite) || 20, 50);
      // Cursor opaco: "<criado_em>|<id>" em base64. O cliente nunca le o conteudo.
      let inicio = 0;
      if (query.cursor) {
        const [, id] = atob(String(query.cursor)).split('|');
        inicio = posts.findIndex((p) => p.id === Number(id)) + 1;
      }
      const pagina = posts.slice(inicio, inicio + limite);
      const ultimo = pagina[pagina.length - 1];
      const temMais = inicio + limite < posts.length;
      const proximo = temMais ? btoa(`${ultimo.criado_em}|${ultimo.id}`) : null;
      return ok(pagina, { proximo_cursor: proximo });
    },
  },
  {
    metodo: 'POST',
    caminho: '/postagens',
    tratar: ({ requisicao, usuarioId }) => {
      const { conteudo, imagem } = (requisicao.corpo ?? {}) as Partial<NovaPostagem>;
      const texto = typeof conteudo === 'string' ? conteudo.trim() : '';
      if (!texto || texto.length > 280) {
        return erro(422, 'dados_invalidos', 'O post deve ter entre 1 e 280 caracteres.');
      }

      // Moderacao acontece ANTES de gravar: reprovado ou indisponivel nao grava nada.
      const minusculo = texto.toLowerCase();
      if (minusculo.includes(GATILHO_MODERACAO_INDISPONIVEL)) {
        return erro(
          503,
          'moderacao_indisponivel',
          'Nao foi possivel analisar seu post agora. Tente de novo.',
        );
      }
      const palavra = Object.keys(PALAVRAS_REPROVADAS).find((p) => minusculo.includes(p));
      if (palavra) {
        return {
          status: 422,
          corpo: {
            erro: {
              codigo: 'conteudo_reprovado',
              mensagem: 'Este conteudo viola as regras da comunidade.',
              motivo: PALAVRAS_REPROVADAS[palavra],
            },
          },
        };
      }

      const novo: Post = {
        id: Math.max(0, ...posts.map((p) => p.id)) + 1,
        autor: autor(usuarios.find((u) => u.id === usuarioId)!),
        conteudo: texto,
        criado_em: new Date().toISOString(),
        curtidas: 0,
        comentarios: 0,
        curtido_por_mim: false,
        // O mock devolve a propria data URI; o back real devolveria a URL onde guardou.
        imagem_url: typeof imagem === 'string' ? imagem : null,
      };
      posts.unshift(novo);
      return ok(novo, undefined, 201);
    },
  },
  // O mock guarda a curtida direto no post (como se so houvesse o usuario logado).
  // Repetir PUT ou DELETE nao muda nada: idempotente como no contrato.
  {
    metodo: 'PUT',
    caminho: '/postagens/:id/curtida',
    tratar: ({ params }) =>
      comPost(params.id, (post) => {
        if (!post.curtido_por_mim) {
          post.curtido_por_mim = true;
          post.curtidas += 1;
        }
        return ok({ curtidas: post.curtidas, curtido_por_mim: true });
      }),
  },
  {
    metodo: 'DELETE',
    caminho: '/postagens/:id/curtida',
    tratar: ({ params }) =>
      comPost(params.id, (post) => {
        if (post.curtido_por_mim) {
          post.curtido_por_mim = false;
          post.curtidas -= 1;
        }
        return ok({ curtidas: post.curtidas, curtido_por_mim: false });
      }),
  },
  {
    metodo: 'GET',
    caminho: '/postagens/:id/comentarios',
    tratar: ({ params, query }) =>
      comPost(params.id, (post) => {
        const lista = comentariosDe(post);
        const limite = Math.min(Number(query.limite) || 20, 50);
        // Cursor opaco: id do ultimo comentario entregue, em base64.
        const inicio = query.cursor
          ? lista.findIndex((c) => c.id === Number(atob(String(query.cursor)))) + 1
          : 0;
        const pagina = lista.slice(inicio, inicio + limite);
        const temMais = inicio + limite < lista.length;
        const proximo = temMais ? btoa(String(pagina[pagina.length - 1].id)) : null;
        return ok(pagina, { proximo_cursor: proximo });
      }),
  },
  {
    metodo: 'POST',
    caminho: '/postagens/:id/comentarios',
    tratar: ({ params, requisicao, usuarioId }) =>
      comPost(params.id, (post) => {
        const { conteudo } = (requisicao.corpo ?? {}) as Partial<NovoComentario>;
        const texto = typeof conteudo === 'string' ? conteudo.trim() : '';
        if (!texto) return erro(422, 'dados_invalidos', 'Escreva um comentario.');

        const lista = comentariosDe(post);
        const novo: Comentario = {
          id: Math.max(post.id * 10_000, ...lista.map((c) => c.id)) + 1,
          autor: autor(usuarios.find((u) => u.id === usuarioId)!),
          conteudo: texto,
          criado_em: new Date().toISOString(),
        };
        lista.push(novo);
        post.comentarios += 1;
        return ok(novo, undefined, 201);
      }),
  },
];

function casar(padrao: string, caminho: string): Record<string, string> | null {
  const a = padrao.split('/');
  const b = caminho.split('/');
  if (a.length !== b.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(':')) params[a[i].slice(1)] = decodeURIComponent(b[i]);
    else if (a[i] !== b[i]) return null;
  }
  return params;
}

export function responder(requisicao: Requisicao): RespostaBruta {
  for (const rota of rotas) {
    if (rota.metodo !== requisicao.metodo) continue;
    const params = casar(rota.caminho, requisicao.caminho);
    if (!params) continue;

    let usuarioId = '';
    if (!rota.publica) {
      const auth = autenticar(requisicao.token);
      if ('falha' in auth) return auth.falha;
      usuarioId = auth.usuarioId;
    }
    return rota.tratar({ requisicao, params, query: requisicao.query ?? {}, usuarioId });
  }
  return erro(404, 'NAO_ENCONTRADO', 'Recurso nao encontrado.');
}
