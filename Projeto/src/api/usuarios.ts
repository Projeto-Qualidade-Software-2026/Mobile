import { requisitar } from './cliente';
import type { Usuario } from './tipos';

export async function buscarEu(): Promise<Usuario> {
  const { dados } = await requisitar<Usuario>({ metodo: 'GET', caminho: '/usuarios/me' });
  return dados;
}
