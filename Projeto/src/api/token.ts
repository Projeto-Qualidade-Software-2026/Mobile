import { criarArmazenamento } from '@/lib/armazenamento';

// SecureStore no celular; localStorage na web (sobrevive a atualizar a pagina).
const armazenamento = criarArmazenamento('auth.token');

// undefined = ainda nao lido do armazenamento.
let cache: string | null | undefined;

export async function obterToken(): Promise<string | null> {
  if (cache === undefined) {
    cache = await armazenamento.ler();
  }
  return cache;
}

export async function salvarToken(token: string): Promise<void> {
  cache = token;
  await armazenamento.gravar(token);
}

export async function limparToken(): Promise<void> {
  cache = null;
  await armazenamento.apagar();
}
