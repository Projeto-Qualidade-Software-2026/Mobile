// Codigos gerados pelo proprio cliente, quando nao ha resposta do servidor para ler.
export const CODIGOS_CLIENTE = {
  semConexao: 'SEM_CONEXAO',
  respostaInvalida: 'RESPOSTA_INVALIDA',
} as const;

// O back (Laravel) nao manda codigo de erro, so a mensagem: o codigo sai do status HTTP.
export const CODIGOS_HTTP = {
  naoAutenticado: 'NAO_AUTENTICADO',
  validacao: 'VALIDACAO',
  naoEncontrado: 'NAO_ENCONTRADO',
  conflito: 'CONFLITO',
  erroServidor: 'ERRO_SERVIDOR',
} as const;

export function codigoDoStatus(status: number): string {
  if (status === 401) return CODIGOS_HTTP.naoAutenticado;
  if (status === 422) return CODIGOS_HTTP.validacao;
  if (status === 404) return CODIGOS_HTTP.naoEncontrado;
  if (status === 409) return CODIGOS_HTTP.conflito;
  return CODIGOS_HTTP.erroServidor;
}

export class ApiErro extends Error {
  readonly codigo: string;
  readonly status: number;
  // So em alguns erros (ex.: conteudo_reprovado traz a categoria da moderacao).
  readonly motivo?: string;

  constructor(codigo: string, mensagem: string, status: number, motivo?: string) {
    super(mensagem);
    this.name = 'ApiErro';
    this.codigo = codigo;
    this.status = status;
    this.motivo = motivo;
  }
}

export function mensagemDeErro(erro: unknown): string {
  if (erro instanceof ApiErro) return erro.message;
  return 'Algo deu errado. Tente novamente.';
}
