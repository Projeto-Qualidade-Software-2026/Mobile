// Codigos gerados pelo proprio cliente, quando nao ha resposta do servidor para ler.
export const CODIGOS_CLIENTE = {
  semConexao: 'SEM_CONEXAO',
  respostaInvalida: 'RESPOSTA_INVALIDA',
} as const;

export class ApiErro extends Error {
  readonly codigo: string;
  readonly status: number;

  constructor(codigo: string, mensagem: string, status: number) {
    super(mensagem);
    this.name = 'ApiErro';
    this.codigo = codigo;
    this.status = status;
  }
}

export function mensagemDeErro(erro: unknown): string {
  if (erro instanceof ApiErro) return erro.message;
  return 'Algo deu errado. Tente novamente.';
}
