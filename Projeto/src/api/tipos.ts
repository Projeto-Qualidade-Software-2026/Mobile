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
  // PENDENTE: foto como data URI ("data:image/jpeg;base64,..."); formato a alinhar com o back.
  imagem?: string;
}

// proximo_cursor nulo = fim da lista. O cursor e opaco: o cliente so devolve o que recebeu.
export interface MetaPaginacao {
  proximo_cursor: string | null;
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
