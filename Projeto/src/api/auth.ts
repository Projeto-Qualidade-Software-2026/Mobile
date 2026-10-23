import { requisitar, usandoBackReal } from './cliente';
import { ApiErro } from './erros';
import { definirUsuarioExterno } from './mock/servidor';
import { limparToken, obterToken, salvarToken } from './token';
import type {
  CredenciaisLogin,
  DadosCadastro,
  RespostaAutenticacao,
  Usuario,
} from './tipos';
import { buscarEu } from './usuarios';

function ehAutenticacao(corpo: unknown): boolean {
  const c = corpo as Partial<RespostaAutenticacao> | null;
  return typeof c?.token === 'string' && typeof c.usuario === 'object' && c.usuario !== null;
}

// As postagens ainda rodam no mock: ele precisa saber quem e o usuario do back real
// para aceitar o token dele e assinar as postagens com o nome certo.
function sincronizarMock(usuario: Usuario | null): void {
  if (usandoBackReal) definirUsuarioExterno(usuario);
}

async function iniciarSessao(resposta: RespostaAutenticacao): Promise<Usuario> {
  await salvarToken(resposta.token);
  sincronizarMock(resposta.usuario);
  return resposta.usuario;
}

// POST /login: "login" aceita e-mail ou identificador publico.
export async function entrar(credenciais: CredenciaisLogin): Promise<Usuario> {
  const resposta = await requisitar<RespostaAutenticacao>(
    { metodo: 'POST', caminho: '/login', corpo: credenciais, publica: true },
    ehAutenticacao,
  );
  return iniciarSessao(resposta);
}

// POST /register: ja devolve o token, entao o usuario sai do cadastro logado.
export async function cadastrar(dados: DadosCadastro): Promise<Usuario> {
  const resposta = await requisitar<RespostaAutenticacao>(
    { metodo: 'POST', caminho: '/register', corpo: dados, publica: true },
    ehAutenticacao,
  );
  return iniciarSessao(resposta);
}

// POST /logout revoga o token no servidor. Mesmo se falhar (sem rede, token ja
// expirado), o token local e apagado para o usuario nao ficar preso logado.
export async function sair(): Promise<void> {
  if (await obterToken()) {
    try {
      await requisitar<unknown>({ metodo: 'POST', caminho: '/logout' });
    } catch {
      // Segue para limpar o token local.
    }
  }
  await limparToken();
  sincronizarMock(null);
}

// Na abertura do app: se ha token salvo, confirma com o servidor quem e o usuario.
// null = sem sessao (nao ha token ou o servidor recusou com 401, que ja apagou o token).
// Qualquer outra falha (sem rede, timeout, 5xx) rejeita: o token continua guardado e
// quem chamou decide como tentar de novo, em vez de mandar o usuario para o login.
export async function restaurarSessao(): Promise<Usuario | null> {
  if (!(await obterToken())) return null;
  try {
    const usuario = await buscarEu();
    sincronizarMock(usuario);
    return usuario;
  } catch (erro) {
    if (erro instanceof ApiErro && erro.status === 401) return null;
    throw erro;
  }
}
