// Contrato com o back (/api/v1). Deve ficar identico aos tipos do web (T-027).
// Datas sempre em ISO 8601 UTC; contagens sempre inteiras.

export interface RespostaSucesso<T, M = undefined> {
  dados: T;
  meta: M;
}

export interface CorpoErro {
  erro: {
    codigo: string;
    mensagem: string;
    motivo?: string;
  };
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
}

export interface UsuarioResumo {
  id: string;
  nome: string;
  usuario: string;
  avatarUrl: string | null;
}

export interface Usuario extends UsuarioResumo {
  email: string;
  bio: string;
  seguidores: number;
  seguindo: number;
  publicacoes: number;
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

// Relacao de quem esta vendo com o perfil; decide o botao da tela sem outra chamada.
export type Amizade = 'nenhuma' | 'pendente_enviada' | 'pendente_recebida' | 'aceita' | 'eu_mesmo';

// Resposta de GET /usuarios/{usuario}.
export interface PerfilUsuario {
  id: number;
  nome: string;
  usuario: string;
  avatar_url: string | null;
  total_postagens: number;
  amizade: Amizade;
  // Nulo quando amizade e nenhuma ou eu_mesmo.
  amizade_id: number | null;
  // PENDENTE: campos abaixo vem do prototipo do Figma, fora do contrato de
  // GET /usuarios/{usuario}. Alinhar com o back.
  curso: string | null;
  // Ano ou periodo, como texto livre: "4o Ano", "Professor".
  ano: string | null;
  bio: string;
  seguidores: number;
  seguindo: number;
}

// Corpo de PUT /usuarios/me (Editar perfil). PENDENTE: rota definida pelo mobile.
export interface EdicaoPerfil {
  nome: string;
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

export interface CredenciaisLogin {
  email: string;
  senha: string;
}

export interface RespostaLogin {
  token: string;
  usuario: Usuario;
}
