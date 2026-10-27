import { ehEnvelope, requisitar } from './cliente';
import { enviarMidia, type ArquivoLocal } from './midias';
import type { PaginaPosts } from './posts';
import type {
  DadosPerfil,
  EdicaoPerfil,
  MetaPaginacao,
  PerfilUsuario,
  Post,
  RespostaPerfil,
  RespostaSucesso,
  ResultadoBusca,
  Usuario,
  UsuarioAmizade,
} from './tipos';

export const CODIGOS_USUARIO = {
  naoEncontrado: 'usuario_nao_encontrado',
  dadosInvalidos: 'dados_invalidos',
} as const;

// Limites da edicao de perfil; acima disso o servidor responde erro de validacao.
export const LIMITES_PERFIL = {
  nome: 60,
  identificador: 30,
  curso: 40,
  ano: 20,
  bio: 160,
} as const;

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

// ---------- Perfil completo (prototipo do Figma): rotas simuladas ----------
// PENDENTE: o back ainda nao tem curso, ano, bio, foto, seguidores nem perfil de
// outro usuario pelo @. Ate la, estas chamadas sao respondidas pelo mock.

type OuvintePerfil = (perfil: PerfilUsuario) => void;
const ouvintesPerfil = new Set<OuvintePerfil>();

// Avisa quem estiver ouvindo (a tela do proprio perfil, a sessao) que o perfil mudou.
export function aoPerfilAtualizado(ouvinte: OuvintePerfil): () => void {
  ouvintesPerfil.add(ouvinte);
  return () => ouvintesPerfil.delete(ouvinte);
}

// "Editar perfil": os campos que o back nao tem (curso, ano, bio, foto). Nome e
// identificador vao antes pelo PUT /perfil real (atualizarPerfil). Com foto nova,
// o arquivo sobe primeiro (POST /midias).
export async function atualizarExtrasPerfil(
  dados: Omit<EdicaoPerfil, 'avatar_url'>,
  foto?: ArquivoLocal | null,
): Promise<PerfilUsuario> {
  const corpo: EdicaoPerfil = foto
    ? { ...dados, avatar_url: (await enviarMidia(foto)).url }
    : dados;
  const { dados: perfil } = await requisitar<RespostaSucesso<PerfilUsuario>>(
    { metodo: 'PUT', caminho: '/usuarios/me', corpo, simulada: true },
    ehEnvelope,
  );
  ouvintesPerfil.forEach((ouvinte) => ouvinte(perfil));
  return perfil;
}

// {usuario} e o @ (identificador publico, sem a arroba), nao o id.
// 404 usuario_nao_encontrado vira ApiErro.
export async function buscarPerfil(usuario: string): Promise<PerfilUsuario> {
  const { dados } = await requisitar<RespostaSucesso<PerfilUsuario>>(
    { metodo: 'GET', caminho: `/usuarios/${encodeURIComponent(usuario)}`, simulada: true },
    ehEnvelope,
  );
  return dados;
}

// Mesma forma paginada do feed. limite: padrao 20, maximo 50.
export async function listarPostagens(
  usuario: string,
  cursor?: string | null,
  limite = 20,
): Promise<PaginaPosts> {
  const { dados, meta } = await requisitar<RespostaSucesso<Post[], MetaPaginacao>>(
    {
      metodo: 'GET',
      caminho: `/usuarios/${encodeURIComponent(usuario)}/postagens`,
      query: { cursor: cursor ?? undefined, limite },
      simulada: true,
    },
    ehEnvelope,
  );
  return { posts: dados, proximoCursor: meta.proximo_cursor, restrito: meta.restrito === true };
}

type UsuarioBusca = UsuarioAmizade & Pick<ResultadoBusca, 'amizade' | 'amizade_id'>;

// Busca pelo @ (com ou sem o simbolo) ou pelo nome: GET /usuarios?busca= do back, ja com
// a relacao de amizade de cada pessoa. Quem esta logado nao aparece no resultado.
export async function buscar(termo: string): Promise<ResultadoBusca[]> {
  const { data } = await requisitar<{ data: UsuarioBusca[] }>({
    metodo: 'GET',
    caminho: '/usuarios',
    query: { busca: termo.trim() },
  });
  return data
    .filter((u) => u.amizade !== 'eu_mesmo')
    .map((u) => ({
      id: u.id,
      nome: u.name,
      usuario: u.identificador_publico ?? '',
      avatar_url: u.avatar_url ?? null,
      curso: u.curso ?? null,
      amizade: u.amizade,
      amizade_id: u.amizade_id,
    }));
}
