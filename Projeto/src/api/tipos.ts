// Contrato com o back (Laravel, prefixo /api). Deve ficar identico aos tipos do web.
// Datas sempre em ISO 8601 UTC; contagens sempre inteiras.
//
// Duas familias de rota convivem aqui:
// - Rotas que o back ja oferece (auth, perfil, amizades): JSON "plano", como o
//   Laravel devolve ({ mensagem, usuario, token }, { amizades: [...] }...).
// - Rotas de postagens: AINDA NAO EXISTEM no back. Sao servidas pelo mock e usam o
//   envelope { dados, meta } / { erro } proposto, ate o back ganhar essas rotas.

// ---------- Erros ----------

// Erros do proprio back: { mensagem } nos controllers, { message, errors } na
// validacao do Laravel (422) e { message: 'Unauthenticated.' } no Sanctum (401).
export interface CorpoErroBack {
  mensagem?: string;
  message?: string;
  errors?: Record<string, string[]>;
}

// Erro no envelope das rotas simuladas (postagens).
export interface CorpoErro {
  erro: {
    codigo: string;
    mensagem: string;
    motivo?: string;
  };
}

// ---------- Usuario, auth e perfil (rotas reais) ----------

export interface Usuario {
  id: number;
  nome: string;
  identificador_publico: string;
  email: string;
  // PENDENTE: o back ainda nao tem foto de perfil. O mock envia; sem ela, o app
  // mostra as iniciais do nome.
  avatar_url?: string | null;
}

// POST /login: "login" aceita o e-mail ou o identificador publico.
export interface CredenciaisLogin {
  login: string;
  senha: string;
}

// POST /register
export interface DadosCadastro {
  nome: string;
  identificador_publico: string;
  email: string;
  senha: string;
  confirmacao_senha: string;
}

// PUT /perfil: so os campos enviados mudam.
export interface DadosPerfil {
  nome?: string;
  identificador_publico?: string;
}

// Resposta de POST /login e POST /register.
export interface RespostaAutenticacao {
  mensagem: string;
  usuario: Usuario;
  token: string;
}

// Resposta de GET /perfil e PUT /perfil.
export interface RespostaPerfil {
  mensagem?: string;
  usuario: Usuario;
}

// ---------- Amizades (rotas reais) ----------

export type StatusAmizade = 'pendente' | 'aceita';

// Usuario como aparece nas amizades (o back usa "name", nome da coluna).
export interface UsuarioAmizade {
  id: number;
  name: string;
  identificador_publico: string | null;
  curso?: string | null;
  avatar_url?: string | null;
}

export interface Amizade {
  id: number;
  solicitante_id: number;
  destinatario_id: number;
  status: StatusAmizade;
  created_at: string;
  updated_at: string;
  solicitante?: UsuarioAmizade;
  destinatario?: UsuarioAmizade;
}

// ---------- Postagens (rotas simuladas, ainda nao existem no back) ----------

export interface RespostaSucesso<T, M = undefined> {
  dados: T;
  meta: M;
}

// Categorias que a moderacao devolve em conteudo_reprovado.
export type MotivoReprovacao = 'violencia' | 'odio' | 'assedio' | 'conteudo_perigoso' | 'outro';

export interface NovaPostagem {
  conteudo: string;
  // PENDENTE: fora do contrato atual de POST /postagens (vem do mockup). O arquivo
  // sobe antes (POST /midias); o post so leva a midia devolvida. Alinhar com o back.
  midia?: Midia;
}

// proximo_cursor nulo = fim da lista. O cursor e opaco: o cliente so devolve o que recebeu.
export interface MetaPaginacao {
  proximo_cursor: string | null;
  // Publicacoes de quem nao e amigo: o back responde 403 e a tela mostra "so para amigos".
  restrito?: boolean;
}

export interface AutorPost {
  id: number;
  nome: string;
  usuario: string;
  avatar_url: string | null;
  // PENDENTE: fora do contrato (vem do prototipo do Figma): selo ao lado do nome
  // no card. Opcional porque o back ainda nao envia.
  curso?: string | null;
}

export interface Post {
  id: number;
  autor: AutorPost;
  conteudo: string;
  criado_em: string;
  curtidas: number;
  comentarios: number;
  curtido_por_mim: boolean;
  // PENDENTE: fora do contrato atual de GET /feed (vem do mockup). Foto ou video.
  midia?: Midia | null;
}

// ---------- Perfil completo (rota simulada, prototipo do Figma) ----------

// Relacao de quem esta vendo com o perfil; decide o botao da tela sem outra chamada.
// (Nao confundir com Amizade, o registro de amizade do back.)
export type RelacaoAmizade =
  | 'nenhuma'
  | 'pendente_enviada'
  | 'pendente_recebida'
  | 'aceita'
  | 'eu_mesmo';

// Resposta de GET /usuarios/{usuario}.
export interface PerfilUsuario {
  id: number;
  nome: string;
  usuario: string;
  avatar_url: string | null;
  total_postagens: number;
  amizade: RelacaoAmizade;
  // Nulo quando amizade e nenhuma ou eu_mesmo.
  amizade_id: number | null;
  // PENDENTE: campos abaixo vem do prototipo do Figma, fora do contrato de
  // GET /usuarios/{usuario}. Alinhar com o back.
  curso: string | null;
  // Ano ou periodo, como texto livre: "4o Ano", "Professor".
  ano: string | null;
  bio: string;
  // Amizades aceitas (total_amigos no back). E o numero mostrado no perfil.
  amigos: number;
  // Do prototipo; o back nao tem seguidores, so amizades (vem 0 com o back real).
  seguidores: number;
  seguindo: number;
}

// Resultado da busca pelo @ (GET /usuarios?busca=), ja com a relacao de amizade.
export interface ResultadoBusca {
  id: number;
  nome: string;
  usuario: string;
  avatar_url: string | null;
  curso: string | null;
  amizade: RelacaoAmizade;
  amizade_id: number | null;
}

// Corpo de PUT /usuarios/me (Editar perfil): os campos do prototipo que o back nao
// tem. Nome e identificador vao pelo PUT /perfil real. PENDENTE: rota do mobile.
export interface EdicaoPerfil {
  curso: string | null;
  ano: string | null;
  bio: string;
  // Nova foto ja enviada por POST /midias; ausente mantem a atual.
  avatar_url?: string;
}

// Resposta de PUT e DELETE /postagens/{id}/curtida.
export interface EstadoCurtida {
  curtidas: number;
  curtido_por_mim: boolean;
}

export interface Comentario {
  id: number;
  autor: AutorPost;
  conteudo: string;
  criado_em: string;
}

export interface NovoComentario {
  conteudo: string;
}

// ---------- Mensagens, noticias e notificacoes (rotas simuladas) ----------

// Mensagens: sem contrato do PMO; formato definido pelo mobile seguindo o Figma
// e as convencoes da API. PENDENTE: alinhar com o back.

// Foto ou video anexado a um post ou mensagem; url vem de POST /midias.
export interface Midia {
  tipo: 'imagem' | 'video';
  url: string;
}

export interface Mensagem {
  id: number;
  conteudo: string;
  midia: Midia | null;
  criado_em: string;
  // true quando quem esta logado enviou (balao azul, a direita).
  de_mim: boolean;
}

export interface Conversa {
  id: number;
  // O outro participante (conversas sao sempre entre duas pessoas).
  participante: AutorPost;
  ultima_mensagem: Omit<Mensagem, 'id'> | null;
  nao_lidas: number;
}

export interface NovaMensagem {
  conteudo: string;
  // O arquivo sobe antes (POST /midias); a mensagem so leva a url devolvida.
  midia?: Midia;
}

// Noticias da universidade: sem contrato do PMO; formato definido pelo mobile
// seguindo o Figma. PENDENTE: alinhar com o back.
export interface Noticia {
  id: number;
  titulo: string;
  resumo: string;
  imagem_url: string | null;
  // Pesquisa, Eventos, Biblioteca, Conquistas, Estagios (ou outra que o back criar).
  categoria: string;
  publicado_em: string;
}

// Notificacoes: sem contrato do PMO; formato definido pelo mobile seguindo o
// Figma (sem "republicou", descartado). PENDENTE: alinhar com o back.
export type TipoNotificacao = 'curtida' | 'comentario' | 'seguir' | 'mencao';

export interface Notificacao {
  id: number;
  tipo: TipoNotificacao;
  // Quem gerou a notificacao.
  usuario: AutorPost;
  // Complemento depois do nome, ja pronto para a tela: "curtiu sua publicacao".
  texto: string;
  criado_em: string;
  lida: boolean;
  // Post relacionado (curtida, comentario, mencao); nulo em "seguir".
  post_id: number | null;
}
