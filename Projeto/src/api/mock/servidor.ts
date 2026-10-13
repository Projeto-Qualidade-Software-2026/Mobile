import type { Query, Requisicao, RespostaBruta } from '../transporte';
import type {
  Amizade,
  Comentario,
  CredenciaisLogin,
  DadosCadastro,
  DadosPerfil,
  NovaPostagem,
  NovoComentario,
  Post,
  Usuario,
} from '../tipos';
import {
  EMAIL_TOKEN_CURTO,
  GATILHO_MODERACAO_INDISPONIVEL,
  PALAVRAS_REPROVADAS,
  SENHA_MOCK,
  amizades,
  autor,
  comentariosDe,
  posts,
  usuarios,
  type UsuarioMock,
} from './dados';

// Simula o back: recebe a requisicao crua e devolve a resposta como o servidor devolveria.
// - Rotas que existem no Laravel (auth, perfil, amizades): mesmo JSON dos controllers.
// - Rotas de postagens (ainda nao existem no back): envelope { dados, meta } / { erro }.

const MINUTO = 60_000;
const DIA = 24 * 60 * MINUTO;

// ---------- Formato do Laravel ----------

function json(corpo: unknown, status = 200): RespostaBruta {
  return { status, corpo };
}

function mensagem(status: number, texto: string): RespostaBruta {
  return { status, corpo: { mensagem: texto } };
}

// Erro de validacao do Laravel ($request->validate): 422 com { message, errors }.
function validacao(errors: Record<string, string[]>): RespostaBruta {
  const primeiro = Object.values(errors)[0][0];
  return { status: 422, corpo: { message: primeiro, errors } };
}

// Resposta do middleware auth:sanctum quando o token falta ou nao vale.
const NAO_AUTENTICADO: RespostaBruta = { status: 401, corpo: { message: 'Unauthenticated.' } };

function publico({ id, nome, identificador_publico, email }: Usuario): Usuario {
  return { id, nome, identificador_publico, email };
}

function resumo(u: UsuarioMock | undefined) {
  return u ? { id: u.id, name: u.nome, identificador_publico: u.identificador_publico } : undefined;
}

// ---------- Envelope das rotas simuladas ----------

function ok(dados: unknown, meta?: unknown, status = 200): RespostaBruta {
  return { status, corpo: { dados, meta } };
}

function erro(status: number, codigo: string, texto: string): RespostaBruta {
  return { status, corpo: { erro: { codigo, mensagem: texto } } };
}

// ---------- Autenticacao ----------

// Token no formato mock.<usuarioId>.<expiraEmMs>. O back real usa token do Sanctum.
function gerarToken(usuarioId: number, validadeMs: number): string {
  return `mock.${usuarioId}.${Date.now() + validadeMs}`;
}

// Com o back real ligado, as postagens continuam aqui no mock: o usuario logado no back
// e registrado com este id, e qualquer token que nao seja do mock e aceito como dele.
const ID_EXTERNO = 0;
let usuarioExterno: UsuarioMock | null = null;

export function definirUsuarioExterno(usuario: Usuario | null): void {
  usuarioExterno = usuario ? { ...publico(usuario), id: ID_EXTERNO, avatarUrl: null } : null;
}

function usuarioPorId(id: number): UsuarioMock | undefined {
  if (id === ID_EXTERNO && usuarioExterno) return usuarioExterno;
  return usuarios.find((u) => u.id === id);
}

function autenticar(token: string | null | undefined): number | null {
  if (!token) return null;
  const [prefixo, id, expira] = token.split('.');
  if (prefixo !== 'mock') return usuarioExterno ? ID_EXTERNO : null;
  const usuarioId = Number(id);
  if (!usuarios.some((u) => u.id === usuarioId)) return null;
  if (Number(expira) < Date.now()) return null;
  return usuarioId;
}

function comPost(id: string, tratar: (post: Post) => RespostaBruta): RespostaBruta {
  const post = posts.find((p) => p.id === Number(id));
  if (!post) return erro(404, 'nao_encontrado', 'Postagem nao encontrada.');
  return tratar(post);
}

function textoDe(valor: unknown): string {
  return typeof valor === 'string' ? valor.trim() : '';
}

interface Contexto {
  requisicao: Requisicao;
  params: Record<string, string>;
  query: Query;
  usuarioId: number;
}

interface Rota {
  metodo: Requisicao['metodo'];
  caminho: string;
  publica?: boolean;
  tratar: (contexto: Contexto) => RespostaBruta;
}

const rotas: Rota[] = [
  // ---------- Auth (AuthController) ----------
  {
    metodo: 'POST',
    caminho: '/login',
    publica: true,
    tratar: ({ requisicao }) => {
      const { login, senha } = (requisicao.corpo ?? {}) as Partial<CredenciaisLogin>;
      const errors: Record<string, string[]> = {};
      if (!textoDe(login)) errors.login = ['Informe seu e-mail ou identificador público.'];
      if (!senha) errors.senha = ['O campo senha é obrigatório.'];
      if (Object.keys(errors).length) return validacao(errors);

      const chave = textoDe(login).toLowerCase();
      const usuario = usuarios.find((u) => u.email === chave || u.identificador_publico === chave);
      if (!usuario || senha !== SENHA_MOCK) {
        return mensagem(401, 'E-mail, identificador ou senha inválidos.');
      }
      const validade = usuario.email === EMAIL_TOKEN_CURTO ? MINUTO : DIA;
      return json({
        mensagem: 'Login realizado com sucesso.',
        usuario: publico(usuario),
        token: gerarToken(usuario.id, validade),
      });
    },
  },
  {
    metodo: 'POST',
    caminho: '/register',
    publica: true,
    tratar: ({ requisicao }) => {
      const dados = (requisicao.corpo ?? {}) as Partial<DadosCadastro>;
      const nome = textoDe(dados.nome);
      const identificador = textoDe(dados.identificador_publico);
      const email = textoDe(dados.email).toLowerCase();
      const errors: Record<string, string[]> = {};
      if (!nome) errors.nome = ['O campo nome é obrigatório.'];
      if (!identificador) errors.identificador_publico = ['O identificador público é obrigatório.'];
      else if (usuarios.some((u) => u.identificador_publico === identificador)) {
        errors.identificador_publico = ['Este identificador público já está em uso.'];
      }
      if (!email.includes('@')) errors.email = ['Informe um e-mail válido.'];
      else if (usuarios.some((u) => u.email === email)) errors.email = ['Este e-mail já está cadastrado.'];
      if (!dados.senha || dados.senha.length < 8) {
        errors.senha = ['A senha deve ter pelo menos 8 caracteres.'];
      } else if (dados.senha !== dados.confirmacao_senha) {
        errors.senha = ['A confirmação da senha não corresponde.'];
      }
      if (Object.keys(errors).length) return validacao(errors);

      const novo: UsuarioMock = {
        id: Math.max(...usuarios.map((u) => u.id)) + 1,
        nome,
        identificador_publico: identificador,
        email,
        avatarUrl: null,
      };
      usuarios.push(novo);
      return json(
        {
          mensagem: 'Usuário cadastrado com sucesso.',
          usuario: publico(novo),
          token: gerarToken(novo.id, DIA),
        },
        201,
      );
    },
  },
  {
    metodo: 'POST',
    caminho: '/logout',
    tratar: () => mensagem(200, 'Logout realizado com sucesso.'),
  },
  // ---------- Perfil (PerfilController) ----------
  {
    metodo: 'GET',
    caminho: '/perfil',
    tratar: ({ usuarioId }) => json({ usuario: publico(usuarioPorId(usuarioId)!) }),
  },
  {
    metodo: 'PUT',
    caminho: '/perfil',
    tratar: ({ requisicao, usuarioId }) => {
      const usuario = usuarioPorId(usuarioId)!;
      const dados = (requisicao.corpo ?? {}) as DadosPerfil;
      const errors: Record<string, string[]> = {};
      if (dados.nome !== undefined && !textoDe(dados.nome)) {
        errors.nome = ['O campo nome é obrigatório.'];
      }
      if (dados.identificador_publico !== undefined) {
        const novo = textoDe(dados.identificador_publico);
        if (!novo) errors.identificador_publico = ['O identificador público é obrigatório.'];
        else if (usuarios.some((u) => u.identificador_publico === novo && u.id !== usuario.id)) {
          errors.identificador_publico = ['Este identificador público já está em uso.'];
        }
      }
      if (Object.keys(errors).length) return validacao(errors);

      if (dados.nome !== undefined) usuario.nome = textoDe(dados.nome);
      if (dados.identificador_publico !== undefined) {
        usuario.identificador_publico = textoDe(dados.identificador_publico);
      }
      return json({ mensagem: 'Perfil atualizado com sucesso.', usuario: publico(usuario) });
    },
  },
  // ---------- Amizades (AmizadeController) ----------
  {
    metodo: 'POST',
    caminho: '/amizades',
    tratar: ({ requisicao, usuarioId }) => {
      const { destinatario_id } = (requisicao.corpo ?? {}) as { destinatario_id?: unknown };
      const destinatarioId = Number(destinatario_id);
      if (!Number.isInteger(destinatarioId) || !usuarios.some((u) => u.id === destinatarioId)) {
        return validacao({ destinatario_id: ['The selected destinatario id is invalid.'] });
      }
      if (destinatarioId === usuarioId) {
        return mensagem(422, 'Você não pode enviar uma solicitação para si mesmo.');
      }
      const existente = amizades.some(
        (a) =>
          (a.solicitante_id === usuarioId && a.destinatario_id === destinatarioId) ||
          (a.solicitante_id === destinatarioId && a.destinatario_id === usuarioId),
      );
      if (existente) {
        return mensagem(409, 'Já existe uma solicitação ou amizade entre esses usuários.');
      }
      const agora = new Date().toISOString();
      const amizade: Amizade = {
        id: Math.max(0, ...amizades.map((a) => a.id)) + 1,
        solicitante_id: usuarioId,
        destinatario_id: destinatarioId,
        status: 'pendente',
        created_at: agora,
        updated_at: agora,
      };
      amizades.push(amizade);
      return json({ mensagem: 'Solicitação de amizade enviada.', amizade }, 201);
    },
  },
  {
    metodo: 'POST',
    caminho: '/amizades/:id/aceitar',
    tratar: ({ params, usuarioId }) => {
      const amizade = amizades.find(
        (a) =>
          a.id === Number(params.id) && a.destinatario_id === usuarioId && a.status === 'pendente',
      );
      if (!amizade) return mensagem(404, 'Solicitação não encontrada ou não pode ser aceita.');
      amizade.status = 'aceita';
      amizade.updated_at = new Date().toISOString();
      return json({ mensagem: 'Solicitação de amizade aceita.', amizade });
    },
  },
  {
    metodo: 'GET',
    caminho: '/amizades/solicitacoes',
    tratar: ({ usuarioId }) =>
      json({
        solicitacoes: amizades
          .filter((a) => a.destinatario_id === usuarioId && a.status === 'pendente')
          .map((a) => ({ ...a, solicitante: resumo(usuarioPorId(a.solicitante_id)) })),
      }),
  },
  {
    metodo: 'GET',
    caminho: '/amizades',
    tratar: ({ usuarioId }) =>
      json({
        amizades: amizades
          .filter(
            (a) =>
              a.status === 'aceita' &&
              (a.solicitante_id === usuarioId || a.destinatario_id === usuarioId),
          )
          .map((a) => ({
            ...a,
            solicitante: resumo(usuarioPorId(a.solicitante_id)),
            destinatario: resumo(usuarioPorId(a.destinatario_id)),
          })),
      }),
  },
  // ---------- Postagens (PENDENTE no back: so existem aqui) ----------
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
        autor: autor(usuarioPorId(usuarioId)!),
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
          autor: autor(usuarioPorId(usuarioId)!),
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

    let usuarioId = -1;
    if (!rota.publica) {
      const autenticado = autenticar(requisicao.token);
      if (autenticado === null) return NAO_AUTENTICADO;
      usuarioId = autenticado;
    }
    return rota.tratar({ requisicao, params, query: requisicao.query ?? {}, usuarioId });
  }
  return { status: 404, corpo: { message: 'Not Found' } };
}
