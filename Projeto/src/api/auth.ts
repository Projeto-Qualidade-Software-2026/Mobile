import { requisitar } from './cliente';
import { ApiErro } from './erros';
import { limparToken, obterToken, salvarToken } from './token';
import type { CredenciaisLogin, RespostaLogin, Usuario } from './tipos';
import { buscarEu } from './usuarios';

export async function entrar(credenciais: CredenciaisLogin): Promise<Usuario> {
  const { dados } = await requisitar<RespostaLogin>({
    metodo: 'POST',
    caminho: '/auth/login',
    corpo: credenciais,
    publica: true,
  });
  await salvarToken(dados.token);
  return dados.usuario;
}

export async function sair(): Promise<void> {
  await limparToken();
}

// Na abertura do app: se ha token salvo, confirma com o servidor quem e o usuario.
// null = sem sessao (nao ha token ou o servidor recusou com 401, que ja apagou o token).
// Qualquer outra falha (sem rede, timeout, 5xx) rejeita: o token continua guardado e
// quem chamou decide como tentar de novo, em vez de mandar o usuario para o login.
export async function restaurarSessao(): Promise<Usuario | null> {
  if (!(await obterToken())) return null;
  try {
    return await buscarEu();
  } catch (erro) {
    if (erro instanceof ApiErro && erro.status === 401) return null;
    throw erro;
  }
}
