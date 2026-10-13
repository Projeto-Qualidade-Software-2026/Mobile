import { requisitar } from './cliente';
import type { DadosPerfil, RespostaPerfil, Usuario } from './tipos';

function ehPerfil(corpo: unknown): boolean {
  const c = corpo as Partial<RespostaPerfil> | null;
  return typeof c?.usuario === 'object' && c.usuario !== null;
}

// GET /perfil: o usuario dono do token.
export async function buscarEu(): Promise<Usuario> {
  const { usuario } = await requisitar<RespostaPerfil>(
    { metodo: 'GET', caminho: '/perfil' },
    ehPerfil,
  );
  return usuario;
}

// PUT /perfil: nome e/ou identificador publico.
export async function atualizarPerfil(dados: DadosPerfil): Promise<Usuario> {
  const { usuario } = await requisitar<RespostaPerfil>(
    { metodo: 'PUT', caminho: '/perfil', corpo: dados },
    ehPerfil,
  );
  return usuario;
}
