// Unico ponto de entrada das telas para falar com o back.
// Telas nao montam URL nem conhecem o envelope { dados, meta } / { erro }.
import * as auth from './auth';
import * as posts from './posts';
import * as usuarios from './usuarios';

export const api = { auth, posts, usuarios };

export { aoNaoAutorizado } from './cliente';
export { ApiErro, mensagemDeErro } from './erros';
export type { PaginaPosts } from './posts';
export type * from './tipos';
