import { requisitar } from './cliente';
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
export async function restaurarSessao(): Promise<Usuario | null> {
  if (!(await obterToken())) return null;
  try {
    return await buscarEu();
  } catch {
    // Um 401 ja apagou o token no cliente. Sem rede, o token fica guardado
    // e a proxima abertura do app tenta de novo.
    return null;
  }
}
