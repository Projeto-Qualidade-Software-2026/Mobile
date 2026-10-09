// Fronteira entre o cliente e "quem responde": o servidor real ou o mock.
// Os dois devolvem o mesmo formato bruto (status + corpo JSON do envelope).

export type Metodo = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

export type Query = Record<string, string | number | undefined>;

export interface Requisicao {
  metodo: Metodo;
  caminho: string;
  query?: Query;
  corpo?: unknown;
  token?: string | null;
}

export interface RespostaBruta {
  status: number;
  corpo: unknown;
}

// Rejeita (como o fetch) apenas quando nao ha resposta: rede, timeout.
export type Transporte = (requisicao: Requisicao) => Promise<RespostaBruta>;
