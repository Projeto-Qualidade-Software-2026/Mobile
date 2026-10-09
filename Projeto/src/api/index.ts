// Unico ponto de entrada das telas para falar com o back.
// Telas nao montam URL nem conhecem o envelope { dados, meta } / { erro }.
import * as auth from './auth';
import * as comentarios from './comentarios';
import * as posts from './posts';
import * as usuarios from './usuarios';

export const api = { auth, comentarios, posts, usuarios };

export { aoNaoAutorizado } from './cliente';
export { ApiErro, CODIGOS_CLIENTE, mensagemDeErro } from './erros';
export { aoPostagemCriada, CODIGOS_POSTAGEM, LIMITE_CONTEUDO } from './posts';
export type { PaginaComentarios } from './comentarios';
export type { PaginaPosts } from './posts';
export type * from './tipos';
