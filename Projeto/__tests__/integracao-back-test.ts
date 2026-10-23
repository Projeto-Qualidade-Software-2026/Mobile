import { ApiErro, api } from '@/api';
import { definirTransporte, requisitar } from '@/api/cliente';
import { SENHA_MOCK } from '@/api/mock/dados';
import { definirUsuarioExterno } from '@/api/mock/servidor';
import { configurarMock, transporteMock } from '@/api/mock/transporte-mock';
import { obterToken, salvarToken } from '@/api/token';
import { criarTransporteHttp } from '@/api/transporte-http';

// Contrato com as rotas que o back (Laravel) ja tem: auth, perfil e amizades.

beforeEach(async () => {
  configurarMock({ atrasoMs: 0, taxaFalha: 0 });
  definirTransporte(transporteMock);
  await api.auth.sair();
});

afterEach(() => {
  definirUsuarioExterno(null);
  jest.restoreAllMocks();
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

describe('transporte HTTP', () => {
  test('monta a URL com o prefixo /api do Laravel e manda o token Bearer', async () => {
    const fetchFalso = jest.fn(async () => new Response('{"usuario":{}}', { status: 200 }));
    jest.spyOn(globalThis, 'fetch').mockImplementation(fetchFalso);

    const transporte = criarTransporteHttp('https://tpost.fly.dev/');
    await transporte({ metodo: 'GET', caminho: '/perfil', token: '1|abc' });

    expect(fetchFalso).toHaveBeenCalledWith(
      'https://tpost.fly.dev/api/perfil',
      expect.objectContaining({
        method: 'GET',
        headers: expect.objectContaining({
          Accept: 'application/json',
          Authorization: 'Bearer 1|abc',
        }),
      }),
    );
  });
});

describe('erros no formato do Laravel', () => {
  test('422 de validacao usa a primeira mensagem de errors', async () => {
    definirTransporte(async () => ({
      status: 422,
      corpo: {
        message: 'Este e-mail já está cadastrado. (and 1 more error)',
        errors: { email: ['Este e-mail já está cadastrado.'], senha: ['Curta.'] },
      },
    }));
    const erro = await capturarErro(requisitar({ metodo: 'POST', caminho: '/register', publica: true }));
    expect(erro).toMatchObject({ codigo: 'VALIDACAO', status: 422, message: 'Este e-mail já está cadastrado.' });
  });

  test('{ mensagem } dos controllers vira a mensagem do erro', async () => {
    definirTransporte(async () => ({ status: 409, corpo: { mensagem: 'Já existe uma solicitação.' } }));
    const erro = await capturarErro(api.amizades.enviarSolicitacao(2));
    expect(erro).toMatchObject({ codigo: 'CONFLITO', message: 'Já existe uma solicitação.' });
  });

  test('401 do Sanctum vira mensagem de sessao expirada', async () => {
    definirTransporte(async () => ({ status: 401, corpo: { message: 'Unauthenticated.' } }));
    const erro = await capturarErro(api.usuarios.buscarEu());
    expect(erro).toMatchObject({ codigo: 'NAO_AUTENTICADO', message: 'Sua sessao expirou. Faca login novamente.' });
  });
});

describe('auth', () => {
  test('login aceita o identificador publico alem do e-mail', async () => {
    const usuario = await api.auth.entrar({ login: 'brunolima', senha: SENHA_MOCK });
    expect(usuario).toEqual({
      id: 2,
      nome: 'Bruno Lima',
      identificador_publico: 'brunolima',
      email: 'bruno@teste.com',
    });
  });

  test('cadastro devolve o usuario ja logado', async () => {
    const usuario = await api.auth.cadastrar({
      nome: 'Pedro',
      identificador_publico: 'pedro123',
      email: 'pedro@tpost.com',
      senha: 'SenhaTeste123!',
      confirmacao_senha: 'SenhaTeste123!',
    });
    expect(usuario.identificador_publico).toBe('pedro123');
    expect(await obterToken()).not.toBeNull();
    expect(await api.usuarios.buscarEu()).toEqual(usuario);
  });

  test('cadastro com confirmacao diferente vira VALIDACAO', async () => {
    const erro = await capturarErro(
      api.auth.cadastrar({
        nome: 'X',
        identificador_publico: 'xis',
        email: 'x@tpost.com',
        senha: '12345678',
        confirmacao_senha: '87654321',
      }),
    );
    expect(erro).toMatchObject({ codigo: 'VALIDACAO', message: 'A confirmação da senha não corresponde.' });
  });

  test('sair chama POST /logout e apaga o token mesmo se o servidor falhar', async () => {
    await salvarToken('1|abc');
    const transporte = jest.fn(async () => ({ status: 500, corpo: null }));
    definirTransporte(transporte);

    await api.auth.sair();
    expect(transporte).toHaveBeenCalledWith(expect.objectContaining({ metodo: 'POST', caminho: '/logout' }));
    expect(await obterToken()).toBeNull();
  });
});

describe('perfil', () => {
  test('PUT /perfil atualiza nome e identificador', async () => {
    await api.auth.entrar({ login: 'carlamendes', senha: SENHA_MOCK });
    const atualizado = await api.usuarios.atualizarPerfil({ nome: 'Carla M.' });
    expect(atualizado).toMatchObject({ nome: 'Carla M.', identificador_publico: 'carlamendes' });
    // O mock guarda estado entre testes: devolve o nome original.
    await api.usuarios.atualizarPerfil({ nome: 'Carla Mendes' });
  });

  test('identificador ja usado vira VALIDACAO', async () => {
    await api.auth.entrar({ login: 'ana@teste.com', senha: SENHA_MOCK });
    const erro = await capturarErro(api.usuarios.atualizarPerfil({ identificador_publico: 'brunolima' }));
    expect(erro).toMatchObject({ codigo: 'VALIDACAO', message: 'Este identificador público já está em uso.' });
  });
});

describe('amizades', () => {
  test('aceitar uma solicitacao recebida move ela para a lista de amigos', async () => {
    await api.auth.entrar({ login: 'ana@teste.com', senha: SENHA_MOCK });
    const [solicitacao] = await api.amizades.solicitacoesRecebidas();
    expect(solicitacao.solicitante?.name).toBe('Carla Mendes');

    await api.amizades.aceitar(solicitacao.id);
    expect(await api.amizades.solicitacoesRecebidas()).toEqual([]);

    const eu = await api.usuarios.buscarEu();
    const amigos = (await api.amizades.listar()).map((a) => api.amizades.amigoDe(a, eu)?.name);
    expect(amigos).toEqual(expect.arrayContaining(['Bruno Lima', 'Carla Mendes']));
  });

  test('solicitacao para si mesmo e recusada', async () => {
    const eu = await api.auth.entrar({ login: 'bruno@teste.com', senha: SENHA_MOCK });
    const erro = await capturarErro(api.amizades.enviarSolicitacao(eu.id));
    expect(erro).toMatchObject({ status: 422, message: 'Você não pode enviar uma solicitação para si mesmo.' });
  });
});

describe('modo hibrido (back real + postagens no mock)', () => {
  test('token do Sanctum e aceito pelo mock e a postagem sai com o nome do usuario real', async () => {
    await salvarToken('7|tokenDoSanctum');
    definirUsuarioExterno({ id: 7, nome: 'Gustavo', identificador_publico: 'gustavo', email: 'g@tpost.com' });

    const post = await api.posts.criarPostagem('Primeiro post integrado');
    expect(post.autor).toMatchObject({ nome: 'Gustavo', usuario: 'gustavo' });
    expect((await api.posts.listarFeed()).posts[0].id).toBe(post.id);
  });

  test('sem usuario externo, token desconhecido continua dando 401', async () => {
    await salvarToken('7|tokenDoSanctum');
    const erro = await capturarErro(api.posts.listarFeed());
    expect(erro.status).toBe(401);
  });
});
