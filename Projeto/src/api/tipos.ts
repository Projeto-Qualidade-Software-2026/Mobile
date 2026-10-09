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
  // PENDENTE: fora do contrato atual de POST /postagens (vem do mockup). Foto como
  // data URI ("data:image/jpeg;base64,..."); formato a alinhar com o back.
  imagem?: string;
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
}

export interface Post {
  id: number;
  autor: AutorPost;
  conteudo: string;
  criado_em: string;
  curtidas: number;
  comentarios: number;
  curtido_por_mim: boolean;
  // PENDENTE: fora do contrato atual de GET /feed (vem do mockup). Alinhar com o back.
  imagem_url?: string | null;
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

export interface CredenciaisLogin {
  email: string;
  senha: string;
}

export interface RespostaLogin {
  token: string;
  usuario: Usuario;
}
