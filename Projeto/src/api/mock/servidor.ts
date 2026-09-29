import type { Query, Requisicao, RespostaBruta } from '../transporte';
import type { CredenciaisLogin } from '../tipos';
import { EMAIL_TOKEN_CURTO, SENHA_MOCK, posts, usuarios } from './dados';

// Simula o back: recebe a requisicao crua e devolve exatamente o envelope da API.

const MINUTO = 60_000;
const DIA = 24 * 60 * MINUTO;

function ok(dados: unknown, meta?: unknown, status = 200): RespostaBruta {
  return { status, corpo: { dados, meta } };
}

function erro(status: number, codigo: string, mensagem: string): RespostaBruta {
  return { status, corpo: { erro: { codigo, mensagem } } };
}

// Token no formato mock.<usuarioId>.<expiraEmMs>. O back real usara JWT.
function gerarToken(usuarioId: string, validadeMs: number): string {
  return `mock.${usuarioId}.${Date.now() + validadeMs}`;
}

type Autenticacao = { usuarioId: string } | { falha: RespostaBruta };

function autenticar(token: string | null | undefined): Autenticacao {
  if (!token) return { falha: erro(401, 'NAO_AUTENTICADO', 'Faca login para continuar.') };
  const [prefixo, usuarioId, expira] = token.split('.');
  if (prefixo !== 'mock' || !usuarios.some((u) => u.id === usuarioId)) {
    return { falha: erro(401, 'TOKEN_INVALIDO', 'Sessao invalida. Faca login novamente.') };
  }
  if (Number(expira) < Date.now()) {
    return { falha: erro(401, 'TOKEN_EXPIRADO', 'Sua sessao expirou. Faca login novamente.') };
  }
  return { usuarioId };
}

interface Contexto {
  requisicao: Requisicao;
  params: Record<string, string>;
  query: Query;
  usuarioId: string;
}

interface Rota {
  metodo: Requisicao['metodo'];
  caminho: string;
  publica?: boolean;
  tratar: (contexto: Contexto) => RespostaBruta;
}

const rotas: Rota[] = [
  {
    metodo: 'POST',
    caminho: '/auth/login',
    publica: true,
    tratar: ({ requisicao }) => {
      const { email, senha } = (requisicao.corpo ?? {}) as Partial<CredenciaisLogin>;
      if (!email?.trim() || !senha) {
        return erro(422, 'VALIDACAO', 'Informe e-mail e senha.');
      }
      const usuario = usuarios.find((u) => u.email === email.trim().toLowerCase());
      if (!usuario || senha !== SENHA_MOCK) {
        return erro(401, 'CREDENCIAIS_INVALIDAS', 'E-mail ou senha incorretos.');
      }
      const validade = usuario.email === EMAIL_TOKEN_CURTO ? MINUTO : DIA;
      return ok({ token: gerarToken(usuario.id, validade), usuario });
    },
  },
  {
    metodo: 'GET',
    caminho: '/usuarios/me',
    tratar: ({ usuarioId }) => ok(usuarios.find((u) => u.id === usuarioId)),
  },
  {
    metodo: 'GET',
    caminho: '/posts',
    tratar: ({ query }) => {
      const limite = Math.min(Number(query.limite) || 10, 50);
      const inicio = Number(query.cursor) || 0;
      const pagina = posts.slice(inicio, inicio + limite);
      const proximo = inicio + limite;
      return ok(pagina, { proximoCursor: proximo < posts.length ? String(proximo) : null });
    },
  },
];

function casar(padrao: string, caminho: string): Record<string, string> | null {
  const a = padrao.split('/');
  const b = caminho.split('/');
  if (a.length !== b.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < a.length; i++) {
    if (a[i].startsWith(':')) params[a[i].slice(1)] = decodeURIComponent(b[i]);
    else if (a[i] !== b[i]) return null;
  }
  return params;
}

export function responder(requisicao: Requisicao): RespostaBruta {
  for (const rota of rotas) {
    if (rota.metodo !== requisicao.metodo) continue;
    const params = casar(rota.caminho, requisicao.caminho);
    if (!params) continue;

    let usuarioId = '';
    if (!rota.publica) {
      const auth = autenticar(requisicao.token);
      if ('falha' in auth) return auth.falha;
      usuarioId = auth.usuarioId;
    }
    return rota.tratar({ requisicao, params, query: requisicao.query ?? {}, usuarioId });
  }
  return erro(404, 'NAO_ENCONTRADO', 'Recurso nao encontrado.');
}
