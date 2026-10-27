import type { Query, Requisicao, RespostaBruta } from '../transporte';
import type {
  Amizade,
  Comentario,
  Conversa,
  CredenciaisLogin,
  DadosCadastro,
  DadosPerfil,
  EdicaoPerfil,
  Mensagem,
  Midia,
  NovaMensagem,
  NovaPostagem,
  NovoComentario,
  Notificacao,
  PerfilUsuario,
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
  conversas,
  novoIdMensagem,
  noticias,
  notificacoes,
  type NotificacaoMock,
  type ConversaMock,
  type MensagemMock,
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

// Usuario exatamente como o back devolve (sem a foto, que o back ainda nao tem).
function publico({ id, nome, identificador_publico, email }: Usuario): Usuario {
  return { id, nome, identificador_publico, email };
}

// Usuario como o back manda nas relacoes (amizades, busca): "name", curso e foto, sem e-mail.
function resumo(u: UsuarioMock | undefined) {
  return u
    ? { id: u.id, name: u.nome, identificador_publico: u.identificador_publico, curso: u.curso, avatar_url: u.avatarUrl }
    : undefined;
}

// Amigos aceitos (nas duas direcoes), como Amizade::idsDosAmigos no back.
function amigosDe(id: number): number[] {
  return amizades
    .filter((a) => a.status === 'aceita' && (a.solicitante_id === id || a.destinatario_id === id))
    .map((a) => (a.solicitante_id === id ? a.destinatario_id : a.solicitante_id));
}

// Mesma regra do feed do back: so o proprio usuario e os amigos aceitos.
function podeVer(vendo: number, dono: number): boolean {
  return vendo === dono || amigosDe(vendo).includes(dono);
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
  usuarioExterno = usuario
    ? {
        ...publico(usuario),
        id: ID_EXTERNO,
        avatarUrl: null,
        curso: null,
        ano: null,
        bio: '',
        seguidores: 0,
        seguindo: 0,
      }
    : null;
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
function perfilVisto(usuario: UsuarioMock, vendo: number): PerfilUsuario {
  const { id, nome, usuario: handle, avatar_url } = autor(usuario);
  return {
    id,
    nome,
    usuario: handle,
    avatar_url,
    total_postagens: posts.filter((p) => p.autor.id === usuario.id).length,
    ...amizadeEntre(vendo, usuario.id),
    curso: usuario.curso,
    ano: usuario.ano,
    bio: usuario.bio,
    amigos: amigosDe(usuario.id).length,
    seguidores: usuario.seguidores,
    seguindo: usuario.seguindo,
  };
}

// Relacao de quem pede (vendo) com o dono do perfil, a partir das amizades do back.
function amizadeEntre(vendo: number, dono: number): Pick<PerfilUsuario, 'amizade' | 'amizade_id'> {
  if (vendo === dono) return { amizade: 'eu_mesmo', amizade_id: null };
  const amizade = amizades.find(
    (a) =>
      (a.solicitante_id === vendo && a.destinatario_id === dono) ||
      (a.solicitante_id === dono && a.destinatario_id === vendo),
  );
  if (!amizade) return { amizade: 'nenhuma', amizade_id: null };
  if (amizade.status === 'aceita') return { amizade: 'aceita', amizade_id: amizade.id };
  return {
    amizade: amizade.solicitante_id === vendo ? 'pendente_enviada' : 'pendente_recebida',
    amizade_id: amizade.id,
  };
}

// {usuario} da rota e o identificador publico; inclui quem entrou pelo back real.
function comUsuario(handle: string, tratar: (usuario: UsuarioMock) => RespostaBruta): RespostaBruta {
  const usuario =
    usuarioExterno?.identificador_publico === handle
      ? usuarioExterno
      : usuarios.find((u) => u.identificador_publico === handle);
  if (!usuario) return erro(404, 'usuario_nao_encontrado', 'Usuario nao encontrado.');
  return tratar(usuario);
}

// Posts e comentarios guardam uma copia do autor: depois de editar o perfil, a copia
// passa a ter o nome, @, foto e curso novos. Pelo id, que nao muda.
function atualizarCopiasDoAutor(usuario: UsuarioMock): void {
  const novoAutor = autor(usuario);
  posts.forEach((p) => {
    if (p.autor.id === usuario.id) p.autor = novoAutor;
    comentariosDe(p).forEach((c) => {
      if (c.autor.id === usuario.id) c.autor = novoAutor;
    });
  });
}

// Conversa vista por quem pede: o outro participante e as nao lidas sao relativos a ele.
function ehMidia(valor: unknown): valor is Midia {
  if (typeof valor !== 'object' || valor === null) return false;
  const { tipo, url } = valor as { tipo?: unknown; url?: unknown };
  return (tipo === 'imagem' || tipo === 'video') && typeof url === 'string' && url.length > 0;
}

function naoLidas(conversa: ConversaMock, vendo: number): number {
  const lidaAte = conversa.lidaAte[vendo] ?? 0;
  return conversa.mensagens.filter((m) => m.autor !== vendo && m.id > lidaAte).length;
}

function mensagemVista(mensagem: MensagemMock, vendo: number): Mensagem {
  return {
    id: mensagem.id,
    conteudo: mensagem.conteudo,
    midia: mensagem.midia,
    criado_em: mensagem.criado_em,
    de_mim: mensagem.autor === vendo,
  };
}

function conversaVista(conversa: ConversaMock, vendo: number): Conversa {
  const outroId = conversa.participantes.find((id) => id !== vendo)!;
  const ultima = conversa.mensagens[conversa.mensagens.length - 1];
  let ultimaMensagem: Conversa['ultima_mensagem'] = null;
  if (ultima) {
    const { id: _id, ...resto } = mensagemVista(ultima, vendo);
    ultimaMensagem = resto;
  }
  return {
    id: conversa.id,
    participante: autor(usuarioPorId(outroId)!),
    ultima_mensagem: ultimaMensagem,
    nao_lidas: naoLidas(conversa, vendo),
  };
}

function minhasConversas(vendo: number): ConversaMock[] {
  return conversas.filter((c) => c.participantes.includes(vendo));
}

// So quem participa enxerga a conversa; para os outros ela "nao existe" (404).
function comConversa(
  id: string,
  vendo: number,
  tratar: (conversa: ConversaMock) => RespostaBruta,
): RespostaBruta {
  const conversa = minhasConversas(vendo).find((c) => c.id === Number(id));
  if (!conversa) return erro(404, 'conversa_nao_encontrada', 'Conversa nao encontrada.');
  return tratar(conversa);
}

function minhasNotificacoes(vendo: number): NotificacaoMock[] {
  return notificacoes.filter((n) => n.para === vendo);
}

function notificacaoVista(notificacao: NotificacaoMock): Notificacao {
  return {
    id: notificacao.id,
    tipo: notificacao.tipo,
    usuario: autor(usuarioPorId(notificacao.de)!),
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
        curso: null,
        ano: null,
        bio: '',
        seguidores: 0,
        seguindo: 0,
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
      atualizarCopiasDoAutor(usuario);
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
    caminho: '/amizades/enviadas',
    tratar: ({ usuarioId }) =>
      json({
        solicitacoes: amizades
          .filter((a) => a.solicitante_id === usuarioId && a.status === 'pendente')
          .map((a) => ({ ...a, destinatario: resumo(usuarioPorId(a.destinatario_id)) })),
      }),
  },
  {
    metodo: 'POST',
    caminho: '/amizades/:id/recusar',
    tratar: ({ params, usuarioId }) => {
      const indice = amizades.findIndex(
        (a) =>
          a.id === Number(params.id) && a.destinatario_id === usuarioId && a.status === 'pendente',
      );
      if (indice < 0) return mensagem(404, 'Solicitação não encontrada ou não pode ser recusada.');
      amizades.splice(indice, 1);
      return mensagem(200, 'Solicitação de amizade recusada.');
    },
  },
  // Quem enviou cancela a pendente; qualquer um dos dois desfaz a aceita.
  {
    metodo: 'DELETE',
    caminho: '/amizades/:id',
    tratar: ({ params, usuarioId }) => {
      const indice = amizades.findIndex(
        (a) =>
          a.id === Number(params.id) &&
          (a.solicitante_id === usuarioId || a.destinatario_id === usuarioId),
      );
      if (indice < 0) return mensagem(404, 'Amizade ou solicitação não encontrada.');
      const amizade = amizades[indice];
      if (amizade.status === 'pendente' && amizade.solicitante_id !== usuarioId) {
        return mensagem(403, 'Só quem enviou a solicitação pode cancelá-la. Para não aceitar, recuse.');
      }
      amizades.splice(indice, 1);
      return mensagem(200, amizade.status === 'aceita' ? 'Amizade desfeita.' : 'Solicitação de amizade cancelada.');
    },
  },
  // ---------- Busca de usuarios (UsuarioController::buscar) ----------
  {
    metodo: 'GET',
    caminho: '/usuarios',
    tratar: ({ query, usuarioId }) => {
      const termo = String(query.busca ?? '').trim().replace(/^@+/, '').toLowerCase();
      if (!termo) return validacao({ busca: ['Informe o @ ou o nome para buscar.'] });
      const ordem = (u: UsuarioMock) => {
        const handle = u.identificador_publico.toLowerCase();
        return handle === termo ? 0 : handle.startsWith(termo) ? 1 : 2;
      };
      const achados = usuarios
        .filter((u) => `${u.identificador_publico} ${u.nome}`.toLowerCase().includes(termo))
        .sort((a, b) => ordem(a) - ordem(b) || a.identificador_publico.localeCompare(b.identificador_publico));
      return json({
        data: achados.map((u) => ({ ...resumo(u), ...amizadeEntre(usuarioId, u.id) })),
        current_page: 1,
        last_page: 1,
      });
    },
  },
  // ---------- Perfil do prototipo (PENDENTE no back: so existe aqui) ----------
  {
    metodo: 'GET',
    caminho: '/usuarios/:usuario',
    tratar: ({ params, usuarioId }) =>
      comUsuario(params.usuario, (usuario) => {
        return ok(perfilVisto(usuario, usuarioId));
      }),
  },
  // Campos do prototipo que o back nao tem. Nome e @ mudam pelo PUT /perfil.
  {
    metodo: 'PUT',
    caminho: '/usuarios/me',
    tratar: ({ requisicao, usuarioId }) => {
      const corpo = (requisicao.corpo ?? {}) as Partial<EdicaoPerfil>;
      const curso = textoDe(corpo.curso);
      const ano = textoDe(corpo.ano);
      const bio = textoDe(corpo.bio);
      if (curso.length > 40 || ano.length > 20 || bio.length > 160) {
        return erro(
          422,
          'dados_invalidos',
          'Confira os campos: curso ate 40, ano ate 20 e bio ate 160 caracteres.',
        );
      }
      const usuario = usuarioPorId(usuarioId)!;
      usuario.curso = curso || null;
      usuario.ano = ano || null;
      usuario.bio = bio;
      if (typeof corpo.avatar_url === 'string' && corpo.avatar_url) {
        usuario.avatarUrl = corpo.avatar_url;
      }
      atualizarCopiasDoAutor(usuario);
      return ok(perfilVisto(usuario, usuarioId));
    },
  },
  {
    metodo: 'GET',
    caminho: '/usuarios/:usuario/postagens',
    tratar: ({ params, query, usuarioId }) =>
      comUsuario(params.usuario, (usuario) => {
        // Como o back (403 para quem nao e amigo): lista vazia marcada como restrita.
        if (!podeVer(usuarioId, usuario.id)) return ok([], { proximo_cursor: null, restrito: true });
        return paginarPosts(
          posts.filter((p) => p.autor.id === usuario.id),
          query,
        );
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
    // Como o back: so posts proprios e de amigos aceitos, mais recentes primeiro.
    tratar: ({ query, usuarioId }) =>
      paginarPosts(
        posts.filter((p) => podeVer(usuarioId, p.autor.id)),
        query,
      ),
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
        autor: autor(usuarioPorId(usuarioId)!),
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
      // Conversa aberta pelo perfil, mas ainda sem mensagens, nao aparece na lista (como no back).
      const lista = minhasConversas(usuarioId)
        .filter((c) => c.mensagens.length > 0)
        .map((c) => conversaVista(c, usuarioId))
        .sort((a, b) =>
          (b.ultima_mensagem?.criado_em ?? '').localeCompare(a.ultima_mensagem?.criado_em ?? ''),
        );
      return ok(lista);
    },
  },
  // Comeca (ou retoma) a conversa com um amigo; sem mensagens, ela so existe para o perfil abrir.
  {
    metodo: 'GET',
    caminho: '/conversas/com/:id',
    tratar: ({ params, usuarioId }) => {
      const outro = usuarioPorId(Number(params.id));
      if (!outro) return erro(404, 'conversa_nao_encontrada', 'Usuario nao encontrado.');
      if (outro.id === usuarioId || !amigosDe(usuarioId).includes(outro.id)) {
        return erro(403, 'acesso_negado', 'Voce so pode enviar mensagens para seus amigos.');
      }
      let conversa = minhasConversas(usuarioId).find((c) => c.participantes.includes(outro.id));
      if (!conversa) {
        conversa = {
          id: Math.max(0, ...conversas.map((c) => c.id)) + 1,
          participantes: [usuarioId, outro.id],
          mensagens: [],
          lidaAte: {},
        };
        conversas.push(conversa);
      }
      return ok(conversaVista(conversa, usuarioId));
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
  // So o autor apaga; os comentarios e as notificacoes do post saem junto.
  {
    metodo: 'DELETE',
    caminho: '/postagens/:id',
    tratar: ({ params, usuarioId }) =>
      comPost(params.id, (post) => {
        if (post.autor.id !== usuarioId) {
          return erro(403, 'acesso_negado', 'Voce so pode apagar as suas publicacoes.');
        }
        posts.splice(posts.indexOf(post), 1);
        for (let i = notificacoes.length - 1; i >= 0; i--) {
          if (notificacoes[i].post_id === post.id) notificacoes.splice(i, 1);
        }
        return ok({ apagado: true });
      }),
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
