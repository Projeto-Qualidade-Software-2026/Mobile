import { Platform } from 'react-native';

import type { Query, Requisicao, RespostaBruta, Transporte } from './transporte';
import { criarTransporteHttp } from './transporte-http';
import type {
  AutorPost,
  Comentario,
  Conversa,
  Mensagem,
  Midia,
  Noticia,
  Notificacao,
  PerfilUsuario,
  Post,
} from './tipos';

// Ponte entre o formato do app e o back real (Laravel). As telas e o mock falam o formato
// do mobile ({ dados, meta }, cursor, autor.nome); o back fala o formato dos controllers
// (paginate do Laravel, usuario.name, publicacoes). Esta camada traduz uma coisa na outra,
// so para as rotas que o app chama com "simulada: true" e so quando ha EXPO_PUBLIC_API_URL.
//
// Diferencas que ela resolve:
// - Paginacao: o cursor do app vira o numero da pagina do Laravel (opaco para as telas).
// - Midia: no app o arquivo "sobe" antes (POST /midias) e o post aponta para a url; no back
//   o arquivo vai junto com o post. Aqui o POST /midias guarda o caminho local, e o post
//   (ou a mensagem, ou a foto de perfil) e enviado em multipart com o arquivo.
// - Curtida, notificacoes e conversas: nomes de rota e de campos diferentes.

type Corpo = Record<string, unknown>;
type Pagina<T> = { data: T[]; current_page: number; last_page: number };

type UsuarioBack = { id: number; name: string; identificador_publico: string | null; curso?: string | null; avatar_url?: string | null };
type PostBack = { id: number; conteudo: string; created_at: string; imagem_url: string | null; video_url: string | null; curtidas_count: number; comentarios_count: number; curtido_por_mim: boolean; usuario: UsuarioBack };
type ComentarioBack = { id: number; conteudo: string; created_at: string; usuario: UsuarioBack };
type MensagemBack = { id: number; remetente_id: number; conteudo: string | null; imagem_url: string | null; created_at: string };

// ---------- Conversao do back para o app ----------

const autor = (u: UsuarioBack): AutorPost => ({
  id: u.id,
  nome: u.name,
  usuario: u.identificador_publico ?? '',
  avatar_url: u.avatar_url ?? null,
  curso: u.curso ?? null,
});

const post = (p: PostBack): Post => ({
  id: p.id,
  autor: autor(p.usuario),
  conteudo: p.conteudo,
  criado_em: p.created_at,
  curtidas: p.curtidas_count,
  comentarios: p.comentarios_count,
  curtido_por_mim: Boolean(p.curtido_por_mim),
  midia: p.video_url ? { tipo: 'video', url: p.video_url } : p.imagem_url ? { tipo: 'imagem', url: p.imagem_url } : null,
});

const comentario = (c: ComentarioBack): Comentario => ({ id: c.id, autor: autor(c.usuario), conteudo: c.conteudo, criado_em: c.created_at });

// Numa conversa, "de mim" e a mensagem que nao veio do outro participante.
const mensagem = (m: MensagemBack, outroId: number): Mensagem => ({
  id: m.id,
  conteudo: m.conteudo ?? '',
  midia: m.imagem_url ? { tipo: 'imagem', url: m.imagem_url } : null,
  criado_em: m.created_at,
  de_mim: m.remetente_id !== outroId,
});

const perfil = (u: Corpo): PerfilUsuario => ({
  id: u.id as number,
  nome: u.nome as string,
  usuario: u.identificador_publico as string,
  avatar_url: (u.avatar_url as string | null) ?? null,
  total_postagens: u.total_publicacoes as number,
  amizade: u.amizade as PerfilUsuario['amizade'],
  amizade_id: (u.amizade_id as number | null) ?? null,
  curso: (u.curso as string | null) ?? null,
  ano: (u.ano as string | null) ?? null,
  bio: (u.bio as string | null) ?? '',
  amigos: (u.total_amigos as number) ?? 0,
  seguidores: 0,
  seguindo: 0,
});

// O app conhece curtida, comentario, seguir e mencao; amizades viram "seguir" (mesmo icone).
const notificacao = (n: Corpo): Notificacao => ({
  id: n.id as number,
  tipo: String(n.tipo).startsWith('amizade') ? 'seguir' : (n.tipo as Notificacao['tipo']),
  usuario: autor(n.autor as UsuarioBack),
  texto: n.texto as string,
  criado_em: n.created_at as string,
  lida: Boolean(n.lida_em),
  post_id: (n.publicacao_id as number | null) ?? null,
});

const proximo = (p: { current_page: number; last_page: number }) => (p.current_page < p.last_page ? String(p.current_page + 1) : null);
const paginaDoCursor = (query?: Query) => Number(query?.cursor) || 1;

// ---------- Respostas no formato do app ----------

const ok = (dados: unknown, meta?: unknown, status = 200): RespostaBruta => ({ status, corpo: { dados, meta } });
const erro = (status: number, codigo: string, texto: string): RespostaBruta => ({ status, corpo: { erro: { codigo, mensagem: texto } } });

// Erro do back no formato que as telas entendem. 401 passa direto: o cliente apaga o token.
function falha(resposta: RespostaBruta, codigo404 = 'nao_encontrado'): RespostaBruta {
  const corpo = (resposta.corpo ?? {}) as { mensagem?: string; message?: string; errors?: Record<string, string[]> };
  if (resposta.status === 401) return resposta;
  const texto = (corpo.errors ? Object.values(corpo.errors)[0]?.[0] : undefined) ?? corpo.mensagem ?? corpo.message ?? 'Algo deu errado. Tente novamente.';
  if (resposta.status === 422) return erro(422, 'dados_invalidos', texto);
  if (resposta.status === 404) return erro(404, codigo404, texto);
  if (resposta.status === 403) return erro(403, 'acesso_negado', texto);
  return erro(resposta.status, 'erro_servidor', texto);
}

const deuCerto = (resposta: RespostaBruta) => resposta.status >= 200 && resposta.status < 300;

// ---------- Arquivo local em multipart ----------

const TIPOS: Record<string, string> = { png: 'image/png', webp: 'image/webp', gif: 'image/gif', jpg: 'image/jpeg', jpeg: 'image/jpeg', mov: 'video/quicktime', webm: 'video/webm', mp4: 'video/mp4' };

// No celular, o FormData do React Native aceita { uri, name, type }; na web, o arquivo
// escolhido e um endereco blob: ou data: e precisa virar Blob antes.
async function anexar(formulario: FormData, campo: string, midia: Midia): Promise<void> {
  const extensao = midia.url.split(/[?#]/)[0].split('.').pop()?.toLowerCase() ?? '';
  const tipo = TIPOS[extensao] ?? (midia.tipo === 'video' ? 'video/mp4' : 'image/jpeg');
  const nome = `${campo}.${Object.keys(TIPOS).find((e) => TIPOS[e] === tipo) ?? 'jpg'}`;
  if (Platform.OS === 'web') {
    const blob = await (await fetch(midia.url)).blob();
    formulario.append(campo, new File([blob], nome, { type: blob.type || tipo }));
    return;
  }
  formulario.append(campo, { uri: midia.url, name: nome, type: tipo } as unknown as Blob);
}

const ehLocal = (url: string) => !/^https?:\/\//.test(url);

// ---------- Rotas ----------

type Chamar = (metodo: Requisicao['metodo'], caminho: string, corpo?: unknown) => Promise<RespostaBruta>;
type Tratar = (params: Record<string, string>, requisicao: Requisicao, chamar: Chamar) => Promise<RespostaBruta>;

// Conversa com o usuario {id}: o back devolve o participante e as mensagens (vazias se nunca falaram).
const conversaDoUsuario: Tratar = async ({ id }, _r, chamar) => {
  const resposta = await chamar('GET', `/conversas/${id}?page=1`);
  if (!deuCerto(resposta)) return falha(resposta, 'conversa_nao_encontrada');
  const { participante, mensagens } = resposta.corpo as { participante: UsuarioBack; mensagens: Pagina<MensagemBack> };
  const ultima = mensagens.data[0] ? mensagem(mensagens.data[0], participante.id) : null;
  return ok({ id: participante.id, participante: autor(participante), ultima_mensagem: ultima && { conteudo: ultima.conteudo, midia: ultima.midia, criado_em: ultima.criado_em, de_mim: ultima.de_mim }, nao_lidas: 0 } satisfies Conversa);
};

const rotas: [Requisicao['metodo'], string, Tratar][] = [
  // ---------- Publicacoes ----------
  ['GET', '/feed', async (_p, r, chamar) => {
    const resposta = await chamar('GET', `/feed?page=${paginaDoCursor(r.query)}`);
    if (!deuCerto(resposta)) return falha(resposta);
    const pagina = resposta.corpo as Pagina<PostBack>;
    return ok(pagina.data.map(post), { proximo_cursor: proximo(pagina) });
  }],
  ['POST', '/postagens', async (_p, r, chamar) => {
    const { conteudo, midia } = (r.corpo ?? {}) as { conteudo?: string; midia?: Midia };
    let corpo: unknown = { conteudo };
    if (midia) {
      const formulario = new FormData();
      formulario.append('conteudo', conteudo ?? '');
      await anexar(formulario, midia.tipo === 'video' ? 'video' : 'imagem', midia);
      corpo = formulario;
    }
    const resposta = await chamar('POST', '/publicacoes', corpo);
    if (!deuCerto(resposta)) return falha(resposta);
    return ok(post((resposta.corpo as { publicacao: PostBack }).publicacao), undefined, 201);
  }],
  ['GET', '/postagens/:id', async ({ id }, _r, chamar) => {
    const resposta = await chamar('GET', `/publicacoes/${id}`);
    if (!deuCerto(resposta)) return falha(resposta);
    return ok(post((resposta.corpo as { publicacao: PostBack }).publicacao));
  }],
  ['DELETE', '/postagens/:id', async ({ id }, _r, chamar) => {
    const resposta = await chamar('DELETE', `/publicacoes/${id}`);
    return deuCerto(resposta) ? ok({ apagado: true }) : falha(resposta);
  }],
  ['PUT', '/postagens/:id/curtida', async ({ id }, _r, chamar) => {
    const resposta = await chamar('PUT', `/publicacoes/${id}/curtida`);
    return deuCerto(resposta) ? ok(curtida(resposta)) : falha(resposta);
  }],
  ['DELETE', '/postagens/:id/curtida', async ({ id }, _r, chamar) => {
    const resposta = await chamar('DELETE', `/publicacoes/${id}/curtida`);
    return deuCerto(resposta) ? ok(curtida(resposta)) : falha(resposta);
  }],
  // O back devolve todos os comentarios de uma vez: uma pagina so.
  ['GET', '/postagens/:id/comentarios', async ({ id }, _r, chamar) => {
    const resposta = await chamar('GET', `/publicacoes/${id}/comentarios`);
    if (!deuCerto(resposta)) return falha(resposta);
    return ok((resposta.corpo as { comentarios: ComentarioBack[] }).comentarios.map(comentario), { proximo_cursor: null });
  }],
  ['POST', '/postagens/:id/comentarios', async ({ id }, r, chamar) => {
    const resposta = await chamar('POST', `/publicacoes/${id}/comentarios`, r.corpo);
    if (!deuCerto(resposta)) return falha(resposta);
    return ok(comentario((resposta.corpo as { comentario: ComentarioBack }).comentario), undefined, 201);
  }],

  // ---------- Perfil e usuarios ----------
  // Curso, ano e bio pelo PUT /perfil; foto nova (caminho local) pelo POST /perfil/foto.
  ['PUT', '/usuarios/me', async (_p, r, chamar) => {
    const { curso, ano, bio, avatar_url } = (r.corpo ?? {}) as { curso?: string | null; ano?: string | null; bio?: string; avatar_url?: string };
    let resposta = await chamar('PUT', '/perfil', { curso: curso || null, ano: ano || null, bio: bio || null });
    if (!deuCerto(resposta)) return falha(resposta);
    if (avatar_url && ehLocal(avatar_url)) {
      const formulario = new FormData();
      await anexar(formulario, 'foto', { tipo: 'imagem', url: avatar_url });
      resposta = await chamar('POST', '/perfil/foto', formulario);
      if (!deuCerto(resposta)) return falha(resposta);
    }
    const eu = (resposta.corpo as { usuario: { identificador_publico: string } }).usuario;
    const completo = await chamar('GET', `/usuarios/${encodeURIComponent(eu.identificador_publico)}`);
    return deuCerto(completo) ? ok(perfil((completo.corpo as { usuario: Corpo }).usuario)) : falha(completo);
  }],
  ['GET', '/usuarios/:usuario', async ({ usuario }, _r, chamar) => {
    const resposta = await chamar('GET', `/usuarios/${encodeURIComponent(usuario)}`);
    if (!deuCerto(resposta)) return falha(resposta, 'usuario_nao_encontrado');
    return ok(perfil((resposta.corpo as { usuario: Corpo }).usuario));
  }],
  // Quem nao e amigo recebe 403 no back: aqui vira lista vazia marcada como restrita.
  ['GET', '/usuarios/:usuario/postagens', async ({ usuario }, r, chamar) => {
    const resposta = await chamar('GET', `/usuarios/${encodeURIComponent(usuario)}/publicacoes?page=${paginaDoCursor(r.query)}`);
    if (resposta.status === 403) return ok([], { proximo_cursor: null, restrito: true });
    if (!deuCerto(resposta)) return falha(resposta, 'usuario_nao_encontrado');
    const pagina = resposta.corpo as Pagina<PostBack>;
    return ok(pagina.data.map(post), { proximo_cursor: proximo(pagina) });
  }],

  // ---------- Midia: o arquivo so sobe junto com quem o usa ----------
  ['POST', '/midias', async (_p, r) => {
    const { tipo, uri } = (r.corpo ?? {}) as { tipo?: Midia['tipo']; uri?: string };
    if ((tipo !== 'imagem' && tipo !== 'video') || !uri) return erro(422, 'dados_invalidos', 'Envie uma foto ou um video.');
    return ok({ tipo, url: uri }, undefined, 201);
  }],

  // ---------- Mensagens (a conversa e o id do outro usuario) ----------
  ['GET', '/conversas', async (_p, _r, chamar) => {
    const resposta = await chamar('GET', '/conversas');
    if (!deuCerto(resposta)) return falha(resposta);
    const lista = (resposta.corpo as { conversas: { participante: UsuarioBack; ultima_mensagem: MensagemBack | null; nao_lidas: number }[] }).conversas;
    return ok(lista.map((c): Conversa => {
      const ultima = c.ultima_mensagem ? mensagem(c.ultima_mensagem, c.participante.id) : null;
      return { id: c.participante.id, participante: autor(c.participante), ultima_mensagem: ultima && { conteudo: ultima.conteudo, midia: ultima.midia, criado_em: ultima.criado_em, de_mim: ultima.de_mim }, nao_lidas: c.nao_lidas };
    }));
  }],
  ['GET', '/conversas/nao-lidas', async (_p, _r, chamar) => {
    const resposta = await chamar('GET', '/conversas');
    if (!deuCerto(resposta)) return falha(resposta);
    const lista = (resposta.corpo as { conversas: { nao_lidas: number }[] }).conversas;
    return ok({ total: lista.reduce((total, c) => total + c.nao_lidas, 0) });
  }],
  ['GET', '/conversas/:id', conversaDoUsuario],
  // No back a conversa e o outro usuario: abrir uma nova e abrir a "existente", mesmo vazia.
  ['GET', '/conversas/com/:id', conversaDoUsuario],
  ['GET', '/conversas/:id/mensagens', async ({ id }, r, chamar) => {
    const resposta = await chamar('GET', `/conversas/${id}?page=${paginaDoCursor(r.query)}`);
    if (!deuCerto(resposta)) return falha(resposta, 'conversa_nao_encontrada');
    const { participante, mensagens } = resposta.corpo as { participante: UsuarioBack; mensagens: Pagina<MensagemBack> };
    return ok(mensagens.data.map((m) => mensagem(m, participante.id)), { proximo_cursor: proximo(mensagens) });
  }],
  // Mensagens aceitam texto e/ou foto (o back nao aceita video em mensagem).
  ['POST', '/conversas/:id/mensagens', async ({ id }, r, chamar) => {
    const { conteudo, midia } = (r.corpo ?? {}) as { conteudo?: string; midia?: Midia };
    if (midia?.tipo === 'video') return erro(422, 'dados_invalidos', 'Nas mensagens da para enviar so fotos.');
    let corpo: unknown = { conteudo };
    if (midia) {
      const formulario = new FormData();
      if (conteudo) formulario.append('conteudo', conteudo);
      await anexar(formulario, 'imagem', midia);
      corpo = formulario;
    }
    const resposta = await chamar('POST', `/conversas/${id}/mensagens`, corpo);
    if (!deuCerto(resposta)) return falha(resposta, 'conversa_nao_encontrada');
    return ok(mensagem((resposta.corpo as { enviada: MensagemBack }).enviada, Number(id)), undefined, 201);
  }],
  // No back, abrir a conversa ja marca as recebidas como lidas.
  ['PUT', '/conversas/:id/lida', async ({ id }, _r, chamar) => {
    const resposta = await chamar('GET', `/conversas/${id}?page=1`);
    return deuCerto(resposta) ? ok({ nao_lidas: 0 }) : falha(resposta, 'conversa_nao_encontrada');
  }],

  // ---------- Noticias e notificacoes ----------
  ['GET', '/noticias', async (_p, r, chamar) => {
    const resposta = await chamar('GET', `/noticias?page=${paginaDoCursor(r.query)}`);
    if (!deuCerto(resposta)) return falha(resposta);
    const pagina = resposta.corpo as Pagina<Noticia>;
    return ok(pagina.data.map((n) => ({ id: n.id, titulo: n.titulo, resumo: n.resumo, imagem_url: n.imagem_url, categoria: n.categoria, publicado_em: n.publicado_em })), { proximo_cursor: proximo(pagina) });
  }],
  // O back devolve as 50 mais recentes de uma vez: uma pagina so.
  ['GET', '/notificacoes', async (_p, _r, chamar) => {
    const resposta = await chamar('GET', '/notificacoes');
    if (!deuCerto(resposta)) return falha(resposta);
    return ok((resposta.corpo as { notificacoes: Corpo[] }).notificacoes.map(notificacao), { proximo_cursor: null });
  }],
  ['GET', '/notificacoes/nao-lidas', async (_p, _r, chamar) => {
    const resposta = await chamar('GET', '/notificacoes');
    return deuCerto(resposta) ? ok({ total: (resposta.corpo as { nao_lidas: number }).nao_lidas }) : falha(resposta);
  }],
  ['PUT', '/notificacoes/lidas', async (_p, _r, chamar) => {
    const resposta = await chamar('POST', '/notificacoes/lidas');
    return deuCerto(resposta) ? ok({ nao_lidas: 0 }) : falha(resposta);
  }],
  ['PUT', '/notificacoes/:id/lida', async ({ id }, _r, chamar) => {
    const resposta = await chamar('POST', `/notificacoes/${id}/lida`);
    return deuCerto(resposta) ? ok({ lida: true }) : falha(resposta);
  }],
];

function curtida(resposta: RespostaBruta) {
  const { curtidas, curtido_por_mim } = resposta.corpo as { curtidas: number; curtido_por_mim: boolean };
  return { curtidas, curtido_por_mim };
}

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

// Transporte das rotas "simuladas" quando o app fala com o back real. `http` pode ser
// trocado nos testes (o padrao e o transporte HTTP do app, com o token de quem chamou).
export function criarTransporteBack(baseUrl: string, http: Transporte = criarTransporteHttp(baseUrl)): Transporte {
  return async (requisicao) => {
    const chamar: Chamar = (metodo, caminho, corpo) => http({ metodo, caminho, corpo, token: requisicao.token });
    for (const [metodo, padrao, tratar] of rotas) {
      if (metodo !== requisicao.metodo) continue;
      const params = casar(padrao, requisicao.caminho);
      if (params) return tratar(params, requisicao, chamar);
    }
    return { status: 404, corpo: { message: 'Not Found' } };
  };
}
