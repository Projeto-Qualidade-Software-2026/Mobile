// Unico ponto de entrada das telas para falar com o back.
// Telas nao montam URL nem conhecem o formato cru das respostas.
import * as amizades from './amizades';
import * as auth from './auth';
import * as comentarios from './comentarios';
import * as posts from './posts';
import * as usuarios from './usuarios';

export const api = { amizades, auth, comentarios, posts, usuarios };

export { aoNaoAutorizado, usandoBackReal } from './cliente';
export { ApiErro, CODIGOS_CLIENTE, CODIGOS_HTTP, mensagemDeErro } from './erros';
export { aoPostagemCriada, CODIGOS_POSTAGEM, LIMITE_CONTEUDO } from './posts';
export type { PaginaComentarios } from './comentarios';
export type { PaginaPosts } from './posts';
export type * from './tipos';
