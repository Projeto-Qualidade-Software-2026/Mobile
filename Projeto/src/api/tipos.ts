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
  };
}

export interface MetaPaginacao {
  proximoCursor: string | null;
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

export interface Post {
  id: string;
  autor: UsuarioResumo;
  texto: string;
  imagemUrl: string | null;
  curtidas: number;
  comentarios: number;
  curtidoPorMim: boolean;
  criadoEm: string;
}

export interface CredenciaisLogin {
  email: string;
  senha: string;
}

export interface RespostaLogin {
  token: string;
  usuario: Usuario;
}
