import { ApiErro, CODIGOS_CLIENTE } from './erros';
import { transporteMock } from './mock/transporte-mock';
import { limparToken, obterToken } from './token';
import type { CorpoErro, RespostaSucesso } from './tipos';
import type { Requisicao, Transporte } from './transporte';
import { criarTransporteHttp } from './transporte-http';

// Sem EXPO_PUBLIC_API_URL o app roda contra o mock. Quando o back subir, basta definir a URL.
const urlApi = process.env.EXPO_PUBLIC_API_URL;

let transporte: Transporte = urlApi ? criarTransporteHttp(urlApi) : transporteMock;

export function definirTransporte(novo: Transporte): void {
  transporte = novo;
}

type Ouvinte = () => void;
const ouvintesNaoAutorizado = new Set<Ouvinte>();

// Chamado quando uma rota protegida responde 401 (o token ja foi apagado).
export function aoNaoAutorizado(ouvinte: Ouvinte): () => void {
  ouvintesNaoAutorizado.add(ouvinte);
  return () => ouvintesNaoAutorizado.delete(ouvinte);
}

function ehSucesso(corpo: unknown): corpo is RespostaSucesso<unknown, unknown> {
  return typeof corpo === 'object' && corpo !== null && 'dados' in corpo;
}

function ehErro(corpo: unknown): corpo is CorpoErro {
  if (typeof corpo !== 'object' || corpo === null || !('erro' in corpo)) return false;
  const { erro } = corpo as { erro: unknown };
  return typeof erro === 'object' && erro !== null && 'codigo' in erro && 'mensagem' in erro;
}

export interface Opcoes extends Omit<Requisicao, 'token'> {
  // Rotas publicas (ex.: login) nao enviam token e um 401 nelas nao derruba a sessao.
  publica?: boolean;
}

export async function requisitar<T, M = undefined>(opcoes: Opcoes): Promise<RespostaSucesso<T, M>> {
  const { publica = false, ...requisicao } = opcoes;
  const token = publica ? null : await obterToken();

  let resposta;
  try {
    resposta = await transporte({ ...requisicao, token });
  } catch {
    throw new ApiErro(
      CODIGOS_CLIENTE.semConexao,
      'Nao foi possivel conectar. Verifique sua internet.',
      0,
    );
  }
  const { status, corpo } = resposta;

  if (status === 401 && !publica) {
    await limparToken();
    ouvintesNaoAutorizado.forEach((ouvinte) => ouvinte());
  }

  if (status >= 200 && status < 300) {
    if (status === 204) return { dados: undefined as T, meta: undefined as M };
    if (ehSucesso(corpo)) return corpo as RespostaSucesso<T, M>;
    throw new ApiErro(CODIGOS_CLIENTE.respostaInvalida, 'Resposta inesperada do servidor.', status);
  }

  if (ehErro(corpo)) {
    throw new ApiErro(corpo.erro.codigo, corpo.erro.mensagem, status, corpo.erro.motivo);
  }
  throw new ApiErro(CODIGOS_CLIENTE.respostaInvalida, 'Resposta inesperada do servidor.', status);
}
