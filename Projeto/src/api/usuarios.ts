import { requisitar } from './cliente';
import { enviarMidia, type ArquivoLocal } from './midias';
import type { PaginaPosts } from './posts';
import type { EdicaoPerfil, MetaPaginacao, PerfilUsuario, Post, Usuario } from './tipos';

export const CODIGOS_USUARIO = {
  naoEncontrado: 'usuario_nao_encontrado',
  dadosInvalidos: 'dados_invalidos',
} as const;

// Limites da edicao de perfil; acima disso o servidor responde dados_invalidos.
export const LIMITES_PERFIL = { nome: 60, curso: 40, ano: 20, bio: 160 } as const;

type OuvintePerfil = (perfil: PerfilUsuario) => void;
const ouvintesPerfil = new Set<OuvintePerfil>();

// Avisa quem estiver ouvindo (a tela do proprio perfil, a sessao) que o perfil mudou.
export function aoPerfilAtualizado(ouvinte: OuvintePerfil): () => void {
  ouvintesPerfil.add(ouvinte);
  return () => ouvintesPerfil.delete(ouvinte);
}

// "Editar perfil". Com foto nova, o arquivo sobe primeiro (POST /midias).
// PENDENTE: rota definida pelo mobile (nao ha contrato). Alinhar com o back.
export async function atualizarPerfil(
  dados: Omit<EdicaoPerfil, 'avatar_url'>,
  foto?: ArquivoLocal | null,
): Promise<PerfilUsuario> {
  const corpo: EdicaoPerfil = foto
    ? { ...dados, avatar_url: (await enviarMidia(foto)).url }
    : dados;
  const { dados: perfil } = await requisitar<PerfilUsuario>({
    metodo: 'PUT',
    caminho: '/usuarios/me',
    corpo,
  });
  ouvintesPerfil.forEach((ouvinte) => ouvinte(perfil));
  return perfil;
}

export async function buscarEu(): Promise<Usuario> {
  const { dados } = await requisitar<Usuario>({ metodo: 'GET', caminho: '/usuarios/me' });
  return dados;
}

// {usuario} e o @ (sem a arroba), nao o id. 404 usuario_nao_encontrado vira ApiErro.
export async function buscarPerfil(usuario: string): Promise<PerfilUsuario> {
  const { dados } = await requisitar<PerfilUsuario>({
    metodo: 'GET',
    caminho: `/usuarios/${encodeURIComponent(usuario)}`,
  });
  return dados;
}

// Mesma forma paginada do feed. limite: padrao 20, maximo 50.
export async function listarPostagens(
  usuario: string,
  cursor?: string | null,
  limite = 20,
): Promise<PaginaPosts> {
  const { dados, meta } = await requisitar<Post[], MetaPaginacao>({
    metodo: 'GET',
    caminho: `/usuarios/${encodeURIComponent(usuario)}/postagens`,
    query: { cursor: cursor ?? undefined, limite },
  });
  return { posts: dados, proximoCursor: meta.proximo_cursor };
}
