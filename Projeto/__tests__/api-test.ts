import { ApiErro, aoNaoAutorizado, api } from '@/api';
import { definirTransporte } from '@/api/cliente';
import { EMAIL_TOKEN_CURTO, SENHA_MOCK } from '@/api/mock/dados';
import { configurarMock, transporteMock } from '@/api/mock/transporte-mock';
import { obterToken, salvarToken } from '@/api/token';

beforeEach(async () => {
  configurarMock({ atrasoMs: 0, taxaFalha: 0 });
  definirTransporte(transporteMock);
  await api.auth.sair();
});

afterEach(() => {
  jest.useRealTimers();
});

async function capturarErro(promessa: Promise<unknown>): Promise<ApiErro> {
  try {
    await promessa;
  } catch (erro) {
    if (erro instanceof ApiErro) return erro;
    throw erro;
  }
  throw new Error('era esperado um ApiErro');
}

describe('login', () => {
  test('sucesso devolve o usuario e guarda o token', async () => {
    const usuario = await api.auth.entrar({ login: 'ana@teste.com', senha: SENHA_MOCK });
    expect(usuario.identificador_publico).toBe('anasouza');
    expect(await obterToken()).toMatch(/^mock\./);
  });

  test('senha errada vira ApiErro sem disparar o 401 global', async () => {
    const ouvinte = jest.fn();
    const remover = aoNaoAutorizado(ouvinte);

    const erro = await capturarErro(api.auth.entrar({ login: 'ana@teste.com', senha: 'x' }));
    expect(erro).toMatchObject({ codigo: 'NAO_AUTENTICADO', status: 401 });
    expect(ouvinte).not.toHaveBeenCalled();
    remover();
  });

  test('campos vazios vira erro de validacao', async () => {
    const erro = await capturarErro(api.auth.entrar({ login: '', senha: '' }));
    expect(erro).toMatchObject({ codigo: 'VALIDACAO', status: 422 });
  });
});

describe('rotas protegidas', () => {
  test('feed pagina pelo cursor do meta ate proximo_cursor nulo', async () => {
    await api.auth.entrar({ login: 'ana@teste.com', senha: SENHA_MOCK });

    // Feed da Ana: so os posts dela e do Bruno (unico amigo aceito), 10 no total.
    const primeira = await api.posts.listarFeed(null, 4);
    expect(primeira.posts).toHaveLength(4);
    expect(primeira.proximoCursor).not.toBeNull();

    const segunda = await api.posts.listarFeed(primeira.proximoCursor, 4);
    const terceira = await api.posts.listarFeed(segunda.proximoCursor, 4);
    expect(terceira.posts).toHaveLength(2);
    expect(terceira.proximoCursor).toBeNull();

    const todos = [...primeira.posts, ...segunda.posts, ...terceira.posts];
    expect(new Set(todos.map((p) => p.id)).size).toBe(todos.length);
    const datas = todos.map((p) => p.criado_em);
    expect(datas).toEqual([...datas].sort().reverse());
    expect(new Set(todos.map((p) => p.autor.usuario))).toEqual(new Set(['anasouza', 'brunolima']));
  });

  test('feed chama GET /feed com limite 20 por padrao e sem cursor na primeira pagina', async () => {
    const transporte = jest.fn(async () => ({
      status: 200,
      corpo: { dados: [], meta: { proximo_cursor: null } },
    }));
    definirTransporte(transporte);

    const pagina = await api.posts.listarFeed();
    expect(pagina).toEqual({ posts: [], proximoCursor: null });
    expect(transporte).toHaveBeenCalledWith(
      expect.objectContaining({
        metodo: 'GET',
        caminho: '/feed',
        query: { cursor: undefined, limite: 20 },
      }),
    );
  });

  test('token expirado: 401 apaga o token e avisa quem estiver ouvindo', async () => {
    jest.useFakeTimers({ doNotFake: ['setTimeout', 'nextTick', 'setImmediate'] });
    await api.auth.entrar({ login: EMAIL_TOKEN_CURTO, senha: SENHA_MOCK });
    jest.setSystemTime(Date.now() + 2 * 60_000);

    const ouvinte = jest.fn();
    const remover = aoNaoAutorizado(ouvinte);
    const erro = await capturarErro(api.posts.listarFeed());

    expect(erro).toMatchObject({ codigo: 'NAO_AUTENTICADO', status: 401 });
    expect(ouvinte).toHaveBeenCalledTimes(1);
    expect(await obterToken()).toBeNull();
    remover();
  });

  test('restaurarSessao com token invalido devolve null e limpa o token', async () => {
    await salvarToken('lixo');
    expect(await api.auth.restaurarSessao()).toBeNull();
    expect(await obterToken()).toBeNull();
  });
});

describe('falhas de transporte', () => {
  test('sem rede vira SEM_CONEXAO', async () => {
    definirTransporte(() => Promise.reject(new TypeError('Network request failed')));
    const erro = await capturarErro(api.posts.listarFeed());
    expect(erro).toMatchObject({ codigo: 'SEM_CONEXAO', status: 0 });
  });

  // Nossa regra (Luca-dev): so 401 vale como "sem sessao"; rede/5xx rejeitam e o app
  // mostra "Nao foi possivel conectar" em vez do login. Token no formato numerico (develop).
  test('sem rede na abertura rejeita (nao e "sem sessao") e mantem o token salvo', async () => {
    await salvarToken('mock.1.9999999999999');
    definirTransporte(() => Promise.reject(new TypeError('Network request failed')));
    const erro = await capturarErro(api.auth.restaurarSessao());
    expect(erro.codigo).toBe('SEM_CONEXAO');
    expect(await obterToken()).toBe('mock.1.9999999999999');
  });

  test('500 na abertura tambem rejeita e mantem o token salvo', async () => {
    await salvarToken('mock.1.9999999999999');
    definirTransporte(async () => ({
      status: 500,
      corpo: { erro: { codigo: 'ERRO_INTERNO', mensagem: 'Erro no servidor.' } },
    }));
    const erro = await capturarErro(api.auth.restaurarSessao());
    expect(erro.status).toBe(500);
    expect(await obterToken()).toBe('mock.1.9999999999999');
  });

  test('500 do servidor repassa codigo e mensagem do envelope', async () => {
    configurarMock({ taxaFalha: 1 });
    // 0.9 fica abaixo da taxa (falha) e acima de 0.5 (500 em vez de queda de rede).
    jest.spyOn(Math, 'random').mockReturnValue(0.9);
    const erro = await capturarErro(api.posts.listarFeed());
    expect(erro).toMatchObject({ codigo: 'ERRO_INTERNO', status: 500 });
    jest.restoreAllMocks();
  });

  test('corpo fora do envelope vira RESPOSTA_INVALIDA', async () => {
    definirTransporte(async () => ({ status: 200, corpo: [1, 2, 3] }));
    const erro = await capturarErro(api.posts.listarFeed());
    expect(erro.codigo).toBe('RESPOSTA_INVALIDA');
  });
});
