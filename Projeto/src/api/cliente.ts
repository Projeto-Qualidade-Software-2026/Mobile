import { ApiErro, CODIGOS_CLIENTE, codigoDoStatus } from './erros';
import { transporteMock } from './mock/transporte-mock';
import { limparToken, obterToken } from './token';
import type { CorpoErro, CorpoErroBack } from './tipos';
import type { Requisicao, Transporte } from './transporte';
import { criarTransporteBack } from './traducao-back';
import { criarTransporteHttp } from './transporte-http';

// Sem EXPO_PUBLIC_API_URL o app roda inteiro contra o mock. Com a URL, tudo vai para o
// back real: as rotas no formato do Laravel (auth, perfil, amizades, busca) direto, e as
// do formato do app (postagens, mensagens, noticias...) pela traducao (traducao-back.ts).
const urlApi = process.env.EXPO_PUBLIC_API_URL;

export const usandoBackReal = !!urlApi;

let transporte: Transporte = urlApi ? criarTransporteHttp(urlApi) : transporteMock;
let transporteSimulado: Transporte = urlApi ? criarTransporteBack(urlApi) : transporteMock;

// Usado nos testes: troca os dois transportes de uma vez.
export function definirTransporte(novo: Transporte): void {
  transporte = novo;
  transporteSimulado = novo;
}

type Ouvinte = () => void;
const ouvintesNaoAutorizado = new Set<Ouvinte>();

// Chamado quando uma rota protegida responde 401 (o token ja foi apagado).
export function aoNaoAutorizado(ouvinte: Ouvinte): () => void {
  ouvintesNaoAutorizado.add(ouvinte);
  return () => ouvintesNaoAutorizado.delete(ouvinte);
}

function ehObjeto(corpo: unknown): corpo is Record<string, unknown> {
  return typeof corpo === 'object' && corpo !== null && !Array.isArray(corpo);
}

// Resposta das rotas simuladas: envelope { dados, meta }.
export function ehEnvelope(corpo: unknown): boolean {
  return typeof corpo === 'object' && corpo !== null && 'dados' in corpo;
}

function ehErroEnvelope(corpo: unknown): corpo is CorpoErro {
  if (!ehObjeto(corpo) || !ehObjeto(corpo.erro)) return false;
  return 'codigo' in corpo.erro && 'mensagem' in corpo.erro;
}

// Laravel: { mensagem } nos controllers; { message, errors } na validacao (422).
function mensagemDoBack(corpo: CorpoErroBack): string | null {
  const primeiroErro = corpo.errors ? Object.values(corpo.errors)[0]?.[0] : undefined;
  return primeiroErro ?? corpo.mensagem ?? corpo.message ?? null;
}

function erroDaResposta(status: number, corpo: unknown): ApiErro {
  if (ehErroEnvelope(corpo)) {
    return new ApiErro(corpo.erro.codigo, corpo.erro.mensagem, status, corpo.erro.motivo);
  }
  const mensagem = ehObjeto(corpo) ? mensagemDoBack(corpo as CorpoErroBack) : null;
  if (status === 401 && (!mensagem || mensagem === 'Unauthenticated.')) {
    return new ApiErro(codigoDoStatus(status), 'Sua sessao expirou. Faca login novamente.', status);
  }
  if (mensagem) return new ApiErro(codigoDoStatus(status), mensagem, status);
  return new ApiErro(CODIGOS_CLIENTE.respostaInvalida, 'Resposta inesperada do servidor.', status);
}

export interface Opcoes extends Omit<Requisicao, 'token'> {
  // Rotas publicas (ex.: login) nao enviam token e um 401 nelas nao derruba a sessao.
  publica?: boolean;
  // Rotas que ainda nao existem no back: sempre respondidas pelo mock.
  simulada?: boolean;
}

// Devolve o corpo JSON da resposta. "valido" confere o formato esperado; fora dele
// vira RESPOSTA_INVALIDA.
export async function requisitar<T>(
  opcoes: Opcoes,
  valido: (corpo: unknown) => boolean = ehObjeto,
): Promise<T> {
  const { publica = false, simulada = false, ...requisicao } = opcoes;
  const token = publica ? null : await obterToken();
  const enviar = simulada ? transporteSimulado : transporte;

  let resposta;
  try {
    resposta = await enviar({ ...requisicao, token });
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
    if (status === 204) return undefined as T;
    if (valido(corpo)) return corpo as T;
    throw new ApiErro(CODIGOS_CLIENTE.respostaInvalida, 'Resposta inesperada do servidor.', status);
  }

  throw erroDaResposta(status, corpo);
}
