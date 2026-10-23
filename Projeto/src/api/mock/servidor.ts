import type { Query, Requisicao, RespostaBruta } from '../transporte';
import type {
  Comentario,
  Conversa,
  CredenciaisLogin,
  EdicaoPerfil,
  Mensagem,
  Midia,
  NovaMensagem,
  NovaPostagem,
  NovoComentario,
  Notificacao,
  PerfilUsuario,
  Post,
} from '../tipos';
import {
  EMAIL_TOKEN_CURTO,
  GATILHO_MODERACAO_INDISPONIVEL,
  PALAVRAS_REPROVADAS,
  SENHA_MOCK,
  amizades,
  autor,
  conversas,
  novoIdMensagem,
  noticias,
  notificacoes,
  type NotificacaoMock,
  type UsuarioMock,
  type ConversaMock,
  type MensagemMock,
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

// Pagina uma lista de posts (mais recentes primeiro) pelo cursor, como o feed.
function paginarPosts(lista: Post[], query: Query): RespostaBruta {
  const limite = Math.min(Number(query.limite) || 20, 50);
  // Cursor opaco: "<criado_em>|<id>" em base64. O cliente nunca le o conteudo.
  let inicio = 0;
  if (query.cursor) {
    const [, id] = atob(String(query.cursor)).split('|');
    inicio = lista.findIndex((p) => p.id === Number(id)) + 1;
  }
  const pagina = lista.slice(inicio, inicio + limite);
  const ultimo = pagina[pagina.length - 1];
  const temMais = inicio + limite < lista.length;
  const proximo = temMais ? btoa(`${ultimo.criado_em}|${ultimo.id}`) : null;
  return ok(pagina, { proximo_cursor: proximo });
}

// Perfil como quem pede (vendo) enxerga: a amizade e relativa a ele.
function perfilVisto(usuario: UsuarioMock, vendo: string): PerfilUsuario {
  const { id, nome, usuario: handle, avatar_url } = autor(usuario);
  return {
    id,
    nome,
    usuario: handle,
    avatar_url,
    total_postagens: posts.filter((p) => p.autor.usuario === handle).length,
    ...amizadeEntre(vendo, usuario.id),
    curso: usuario.curso,
    ano: usuario.ano,
    bio: usuario.bio,
    seguidores: usuario.seguidores,
    seguindo: usuario.seguindo,
  };
}

// Relacao de quem pede (vendo) com o dono do perfil.
function amizadeEntre(vendo: string, dono: string): Pick<PerfilUsuario, 'amizade' | 'amizade_id'> {
  if (vendo === dono) return { amizade: 'eu_mesmo', amizade_id: null };
  const amizade = amizades.find(
    (a) => (a.de === vendo && a.para === dono) || (a.de === dono && a.para === vendo),
  );
  if (!amizade) return { amizade: 'nenhuma', amizade_id: null };
  if (amizade.aceita) return { amizade: 'aceita', amizade_id: amizade.id };
  return {
    amizade: amizade.de === vendo ? 'pendente_enviada' : 'pendente_recebida',
    amizade_id: amizade.id,
  };
}

function comUsuario(handle: string, tratar: (usuario: UsuarioMock) => RespostaBruta): RespostaBruta {
  const usuario = usuarios.find((u) => u.usuario === handle);
  if (!usuario) return erro(404, 'usuario_nao_encontrado', 'Usuario nao encontrado.');
  return tratar(usuario);
}

// Conversa vista por quem pede: o outro participante e as nao lidas sao relativos a ele.
function ehMidia(valor: unknown): valor is Midia {
  if (typeof valor !== 'object' || valor === null) return false;
  const { tipo, url } = valor as { tipo?: unknown; url?: unknown };
  return (tipo === 'imagem' || tipo === 'video') && typeof url === 'string' && url.length > 0;
}

function naoLidas(conversa: ConversaMock, vendo: string): number {
  const lidaAte = conversa.lidaAte[vendo] ?? 0;
  return conversa.mensagens.filter((m) => m.autor !== vendo && m.id > lidaAte).length;
}

function mensagemVista(mensagem: MensagemMock, vendo: string): Mensagem {
  return {
    id: mensagem.id,
    conteudo: mensagem.conteudo,
    midia: mensagem.midia,
    criado_em: mensagem.criado_em,
    de_mim: mensagem.autor === vendo,
  };
}

function conversaVista(conversa: ConversaMock, vendo: string): Conversa {
  const outroId = conversa.participantes.find((id) => id !== vendo)!;
  const ultima = conversa.mensagens[conversa.mensagens.length - 1];
  let ultimaMensagem: Conversa['ultima_mensagem'] = null;
  if (ultima) {
    const { id: _id, ...resto } = mensagemVista(ultima, vendo);
    ultimaMensagem = resto;
  }
  return {
    id: conversa.id,
    participante: autor(usuarios.find((u) => u.id === outroId)!),
    ultima_mensagem: ultimaMensagem,
    nao_lidas: naoLidas(conversa, vendo),
  };
}

function minhasConversas(vendo: string): ConversaMock[] {
  return conversas.filter((c) => c.participantes.includes(vendo));
}

// So quem participa enxerga a conversa; para os outros ela "nao existe" (404).
function comConversa(
  id: string,
  vendo: string,
  tratar: (conversa: ConversaMock) => RespostaBruta,
): RespostaBruta {
  const conversa = minhasConversas(vendo).find((c) => c.id === Number(id));
  if (!conversa) return erro(404, 'conversa_nao_encontrada', 'Conversa nao encontrada.');
  return tratar(conversa);
}

function minhasNotificacoes(vendo: string): NotificacaoMock[] {
  return notificacoes.filter((n) => n.para === vendo);
}

function notificacaoVista(notificacao: NotificacaoMock): Notificacao {
  return {
    id: notificacao.id,
    tipo: notificacao.tipo,
    usuario: autor(usuarios.find((u) => u.id === notificacao.de)!),
    texto: notificacao.texto,
    criado_em: notificacao.criado_em,
    lida: notificacao.lida,
    post_id: notificacao.post_id,
  };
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
  // Depois de /usuarios/me: "me" nao e um @ de usuario.
  {
    metodo: 'GET',
    caminho: '/usuarios/:usuario',
    tratar: ({ params, usuarioId }) =>
      comUsuario(params.usuario, (usuario) => {
        return ok(perfilVisto(usuario, usuarioId));
      }),
  },
  {
    metodo: 'PUT',
    caminho: '/usuarios/me',
    tratar: ({ requisicao, usuarioId }) => {
      const corpo = (requisicao.corpo ?? {}) as Partial<EdicaoPerfil>;
      const texto = (valor: unknown) => (typeof valor === 'string' ? valor.trim() : '');
      const nome = texto(corpo.nome);
      const curso = texto(corpo.curso);
      const ano = texto(corpo.ano);
      const bio = texto(corpo.bio);
      if (!nome || nome.length > 60 || curso.length > 40 || ano.length > 20 || bio.length > 160) {
        return erro(
          422,
          'dados_invalidos',
          'Confira os campos: nome obrigatorio (ate 60), curso ate 40, ano ate 20, bio ate 160.',
        );
      }
      const usuario = usuarios.find((u) => u.id === usuarioId)!;
      usuario.nome = nome;
      usuario.curso = curso || null;
      usuario.ano = ano || null;
      usuario.bio = bio;
      if (typeof corpo.avatar_url === 'string' && corpo.avatar_url) {
        usuario.avatarUrl = corpo.avatar_url;
      }
      // Posts e comentarios guardam uma copia do autor: atualiza para nome/foto novos.
      const novoAutor = autor(usuario);
      posts.forEach((p) => {
        if (p.autor.usuario === usuario.usuario) p.autor = novoAutor;
      });
      posts.forEach((p) =>
        comentariosDe(p).forEach((c) => {
          if (c.autor.usuario === usuario.usuario) c.autor = novoAutor;
        }),
      );
      return ok(perfilVisto(usuario, usuarioId));
    },
  },
  {
    metodo: 'GET',
    caminho: '/usuarios/:usuario/postagens',
    tratar: ({ params, query }) =>
      comUsuario(params.usuario, (usuario) =>
        paginarPosts(
          posts.filter((p) => p.autor.usuario === usuario.usuario),
          query,
        ),
      ),
  },
  {
    metodo: 'GET',
    caminho: '/feed',
    tratar: ({ query }) => paginarPosts(posts, query),
  },
  {
    metodo: 'POST',
    caminho: '/postagens',
    tratar: ({ requisicao, usuarioId }) => {
      const { conteudo, midia } = (requisicao.corpo ?? {}) as Partial<NovaPostagem>;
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
        midia: ehMidia(midia) ? midia : null,
      };
      posts.unshift(novo);
      return ok(novo, undefined, 201);
    },
  },
  {
    metodo: 'GET',
    caminho: '/noticias',
    tratar: ({ query }) => {
      // Mais recentes primeiro; o cursor (opaco) e o id da ultima entregue, em base64.
      const lista = [...noticias].sort((a, b) => b.publicado_em.localeCompare(a.publicado_em));
      const limite = Math.min(Number(query.limite) || 10, 50);
      const inicio = query.cursor
        ? lista.findIndex((n) => n.id === Number(atob(String(query.cursor)))) + 1
        : 0;
      const pagina = lista.slice(inicio, inicio + limite);
      const temMais = inicio + limite < lista.length;
      const proximo = temMais ? btoa(String(pagina[pagina.length - 1].id)) : null;
      return ok(pagina, { proximo_cursor: proximo });
    },
  },
  {
    metodo: 'GET',
    caminho: '/notificacoes',
    tratar: ({ query, usuarioId }) => {
      // Mais recentes primeiro; o cursor (opaco) e o id da ultima entregue, em base64.
      const lista = minhasNotificacoes(usuarioId).sort((a, b) =>
        b.criado_em.localeCompare(a.criado_em),
      );
      const limite = Math.min(Number(query.limite) || 20, 50);
      const inicio = query.cursor
        ? lista.findIndex((n) => n.id === Number(atob(String(query.cursor)))) + 1
        : 0;
      const pagina = lista.slice(inicio, inicio + limite);
      const temMais = inicio + limite < lista.length;
      const proximo = temMais ? btoa(String(pagina[pagina.length - 1].id)) : null;
      return ok(
        pagina.map((n) => notificacaoVista(n)),
        { proximo_cursor: proximo },
      );
    },
  },
  {
    metodo: 'GET',
    caminho: '/notificacoes/nao-lidas',
    tratar: ({ usuarioId }) =>
      ok({ total: minhasNotificacoes(usuarioId).filter((n) => !n.lida).length }),
  },
  {
    metodo: 'PUT',
    caminho: '/notificacoes/:id/lida',
    tratar: ({ params, usuarioId }) => {
      const notificacao = minhasNotificacoes(usuarioId).find((n) => n.id === Number(params.id));
      if (!notificacao) return erro(404, 'nao_encontrado', 'Notificacao nao encontrada.');
      notificacao.lida = true;
      return ok({ lida: true });
    },
  },
  {
    metodo: 'PUT',
    caminho: '/notificacoes/lidas',
    tratar: ({ usuarioId }) => {
      minhasNotificacoes(usuarioId).forEach((n) => {
        n.lida = true;
      });
      return ok({ nao_lidas: 0 });
    },
  },
  // Upload de foto/video. O mock roda no aparelho: o caminho local ja serve de url.
  {
    metodo: 'POST',
    caminho: '/midias',
    tratar: ({ requisicao }) => {
      const { tipo, uri } = (requisicao.corpo ?? {}) as { tipo?: unknown; uri?: unknown };
      if ((tipo !== 'imagem' && tipo !== 'video') || typeof uri !== 'string' || !uri) {
        return erro(422, 'dados_invalidos', 'Envie uma foto ou um video.');
      }
      return ok({ tipo, url: uri }, undefined, 201);
    },
  },
  {
    metodo: 'GET',
    caminho: '/conversas',
    tratar: ({ usuarioId }) => {
      const lista = minhasConversas(usuarioId)
        .map((c) => conversaVista(c, usuarioId))
        .sort((a, b) =>
          (b.ultima_mensagem?.criado_em ?? '').localeCompare(a.ultima_mensagem?.criado_em ?? ''),
        );
      return ok(lista);
    },
  },
  // Antes de /conversas/:id: "nao-lidas" nao e um id.
  {
    metodo: 'GET',
    caminho: '/conversas/nao-lidas',
    tratar: ({ usuarioId }) =>
      ok({ total: minhasConversas(usuarioId).reduce((t, c) => t + naoLidas(c, usuarioId), 0) }),
  },
  {
    metodo: 'GET',
    caminho: '/conversas/:id',
    tratar: ({ params, usuarioId }) =>
      comConversa(params.id, usuarioId, (c) => ok(conversaVista(c, usuarioId))),
  },
  {
    metodo: 'GET',
    caminho: '/conversas/:id/mensagens',
    tratar: ({ params, query, usuarioId }) =>
      comConversa(params.id, usuarioId, (conversa) => {
        // Mais novas primeiro; o cursor (opaco) e o id da ultima entregue, em base64.
        const lista = [...conversa.mensagens].reverse();
        const limite = Math.min(Number(query.limite) || 30, 50);
        const inicio = query.cursor
          ? lista.findIndex((m) => m.id === Number(atob(String(query.cursor)))) + 1
          : 0;
        const pagina = lista.slice(inicio, inicio + limite);
        const temMais = inicio + limite < lista.length;
        const proximo = temMais ? btoa(String(pagina[pagina.length - 1].id)) : null;
        return ok(
          pagina.map((m) => mensagemVista(m, usuarioId)),
          { proximo_cursor: proximo },
        );
      }),
  },
  {
    metodo: 'POST',
    caminho: '/conversas/:id/mensagens',
    tratar: ({ params, requisicao, usuarioId }) =>
      comConversa(params.id, usuarioId, (conversa) => {
        const { conteudo, midia } = (requisicao.corpo ?? {}) as Partial<NovaMensagem>;
        const texto = typeof conteudo === 'string' ? conteudo.trim() : '';
        const anexo = ehMidia(midia) ? midia : null;
        if ((!texto && !anexo) || texto.length > 1000) {
          return erro(
            422,
            'dados_invalidos',
            'A mensagem deve ter texto (ate 1000 caracteres) ou foto/video.',
          );
        }
        const nova: MensagemMock = {
          id: novoIdMensagem(),
          autor: usuarioId,
          conteudo: texto,
          midia: anexo,
          criado_em: new Date().toISOString(),
        };
        conversa.mensagens.push(nova);
        // Quem envia ja leu tudo ate a propria mensagem.
        conversa.lidaAte[usuarioId] = nova.id;
        return ok(mensagemVista(nova, usuarioId), undefined, 201);
      }),
  },
  {
    metodo: 'PUT',
    caminho: '/conversas/:id/lida',
    tratar: ({ params, usuarioId }) =>
      comConversa(params.id, usuarioId, (conversa) => {
        const ultima = conversa.mensagens[conversa.mensagens.length - 1];
        if (ultima) conversa.lidaAte[usuarioId] = ultima.id;
        return ok({ nao_lidas: 0 });
      }),
  },
  {
    metodo: 'GET',
    caminho: '/postagens/:id',
    tratar: ({ params }) => comPost(params.id, (post) => ok(post)),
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
