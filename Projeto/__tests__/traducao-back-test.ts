import { criarTransporteBack } from '@/api/traducao-back';
import type { Requisicao, RespostaBruta } from '@/api/transporte';

// Traducao entre o formato do app ({ dados, meta }, cursor, autor.nome) e o do back real
// (Laravel). O "back" aqui e um transporte falso que responde como os controllers.

const autorBack = { id: 2, name: 'Bruno Lima', identificador_publico: 'brunolima', curso: 'Engenharia Civil', avatar_url: null };
const postBack = (id: number, extra: Record<string, unknown> = {}) => ({
  id, conteudo: `post ${id}`, created_at: '2026-10-21T10:00:00.000000Z', imagem_url: null, video_url: null,
  curtidas_count: 3, comentarios_count: 1, curtido_por_mim: false, usuario: autorBack, ...extra,
});

function backFalso(responder: (r: Requisicao) => RespostaBruta) {
  const chamadas: Requisicao[] = [];
  const http = jest.fn(async (r: Requisicao) => {
    chamadas.push(r);
    return responder(r);
  });
  return { transporte: criarTransporteBack('http://back.test', http), chamadas };
}

describe('feed e publicacoes', () => {
  test('o cursor do app vira a pagina do Laravel e o post vem no formato do app', async () => {
    const { transporte, chamadas } = backFalso(() => ({
      status: 200,
      corpo: { data: [postBack(1, { video_url: 'https://back.test/v.mp4' })], current_page: 2, last_page: 3 },
    }));

    const resposta = await transporte({ metodo: 'GET', caminho: '/feed', query: { cursor: '2', limite: 20 }, token: '1|abc' });

    expect(chamadas[0]).toMatchObject({ metodo: 'GET', caminho: '/feed?page=2', token: '1|abc' });
    expect(resposta).toEqual({
      status: 200,
      corpo: {
        dados: [{
          id: 1, conteudo: 'post 1', criado_em: '2026-10-21T10:00:00.000000Z', curtidas: 3, comentarios: 1, curtido_por_mim: false,
          midia: { tipo: 'video', url: 'https://back.test/v.mp4' },
          autor: { id: 2, nome: 'Bruno Lima', usuario: 'brunolima', avatar_url: null, curso: 'Engenharia Civil' },
        }],
        meta: { proximo_cursor: '3' },
      },
    });
  });

  test('ultima pagina devolve cursor nulo', async () => {
    const { transporte } = backFalso(() => ({ status: 200, corpo: { data: [], current_page: 1, last_page: 1 } }));
    const resposta = await transporte({ metodo: 'GET', caminho: '/feed' });
    expect(resposta.corpo).toEqual({ dados: [], meta: { proximo_cursor: null } });
  });

  test('curtida idempotente usa PUT/DELETE /publicacoes/{id}/curtida', async () => {
    const { transporte, chamadas } = backFalso(() => ({ status: 200, corpo: { mensagem: 'ok', curtidas: 4, curtido_por_mim: true } }));

    const resposta = await transporte({ metodo: 'PUT', caminho: '/postagens/7/curtida' });

    expect(chamadas[0]).toMatchObject({ metodo: 'PUT', caminho: '/publicacoes/7/curtida' });
    expect(resposta.corpo).toEqual({ dados: { curtidas: 4, curtido_por_mim: true }, meta: undefined });
  });

  test('apagar post vai para DELETE /publicacoes/{id} e 403 vira acesso_negado', async () => {
    const { transporte } = backFalso(() => ({ status: 403, corpo: { mensagem: 'Você só pode apagar as suas publicações.' } }));

    const resposta = await transporte({ metodo: 'DELETE', caminho: '/postagens/7' });

    expect(resposta).toEqual({ status: 403, corpo: { erro: { codigo: 'acesso_negado', mensagem: 'Você só pode apagar as suas publicações.' } } });
  });

  test('POST /midias guarda o arquivo local e o post sobe com ele em multipart', async () => {
    const { transporte, chamadas } = backFalso(() => ({ status: 201, corpo: { publicacao: postBack(9, { imagem_url: 'https://back.test/p.png' }) } }));

    const midia = await transporte({ metodo: 'POST', caminho: '/midias', corpo: { tipo: 'imagem', uri: 'file:///foto.png' } });
    expect(chamadas).toHaveLength(0);
    expect(midia).toEqual({ status: 201, corpo: { dados: { tipo: 'imagem', url: 'file:///foto.png' }, meta: undefined } });

    const resposta = await transporte({ metodo: 'POST', caminho: '/postagens', corpo: { conteudo: 'Com foto', midia: { tipo: 'imagem', url: 'file:///foto.png' } } });

    expect(chamadas[0]).toMatchObject({ metodo: 'POST', caminho: '/publicacoes' });
    expect(chamadas[0].corpo).toBeInstanceOf(FormData);
    expect((resposta.corpo as { dados: { midia: unknown } }).dados.midia).toEqual({ tipo: 'imagem', url: 'https://back.test/p.png' });
  });

  test('validacao (422) vira dados_invalidos com a primeira mensagem', async () => {
    const { transporte } = backFalso(() => ({ status: 422, corpo: { message: 'x', errors: { conteudo: ['The conteudo field is required.'] } } }));

    const resposta = await transporte({ metodo: 'POST', caminho: '/postagens', corpo: { conteudo: '' } });

    expect(resposta).toEqual({ status: 422, corpo: { erro: { codigo: 'dados_invalidos', mensagem: 'The conteudo field is required.' } } });
  });

  test('401 passa direto (o cliente apaga o token)', async () => {
    const { transporte } = backFalso(() => ({ status: 401, corpo: { message: 'Unauthenticated.' } }));
    expect(await transporte({ metodo: 'GET', caminho: '/feed' })).toEqual({ status: 401, corpo: { message: 'Unauthenticated.' } });
  });
});

describe('perfil', () => {
  const perfilBack = { id: 2, nome: 'Bruno Lima', identificador_publico: 'brunolima', curso: 'Engenharia Civil', ano: '3º Ano', bio: null, avatar_url: null, total_publicacoes: 4, total_amigos: 2, amizade: 'aceita', amizade_id: 1 };

  test('perfil pelo @ traz amigos e a relacao; 404 vira usuario_nao_encontrado', async () => {
    const { transporte } = backFalso((r) => (r.caminho === '/usuarios/brunolima'
      ? { status: 200, corpo: { usuario: perfilBack } }
      : { status: 404, corpo: { mensagem: 'Usuário não encontrado.' } }));

    const encontrado = await transporte({ metodo: 'GET', caminho: '/usuarios/brunolima' });
    expect((encontrado.corpo as { dados: unknown }).dados).toMatchObject({ usuario: 'brunolima', total_postagens: 4, amigos: 2, amizade: 'aceita', amizade_id: 1, bio: '' });

    const ausente = await transporte({ metodo: 'GET', caminho: '/usuarios/ninguem' });
    expect(ausente.corpo).toEqual({ erro: { codigo: 'usuario_nao_encontrado', mensagem: 'Usuário não encontrado.' } });
  });

  test('publicacoes de quem nao e amigo (403) viram lista restrita', async () => {
    const { transporte } = backFalso(() => ({ status: 403, corpo: { mensagem: 'Apenas amigos podem ver as publicações deste usuário.' } }));

    const resposta = await transporte({ metodo: 'GET', caminho: '/usuarios/elisa/postagens' });

    expect(resposta).toEqual({ status: 200, corpo: { dados: [], meta: { proximo_cursor: null, restrito: true } } });
  });

  test('editar perfil: curso/ano/bio no PUT /perfil, foto local no POST /perfil/foto', async () => {
    const { transporte, chamadas } = backFalso((r) => (r.caminho === '/usuarios/anasouza'
      ? { status: 200, corpo: { usuario: { ...perfilBack, identificador_publico: 'anasouza', amizade: 'eu_mesmo' } } }
      : { status: 200, corpo: { usuario: { identificador_publico: 'anasouza' } } }));

    await transporte({ metodo: 'PUT', caminho: '/usuarios/me', corpo: { curso: 'Direito', ano: '', bio: 'Oi', avatar_url: 'file:///eu.jpg' } });

    expect(chamadas.map((c) => `${c.metodo} ${c.caminho}`)).toEqual(['PUT /perfil', 'POST /perfil/foto', 'GET /usuarios/anasouza']);
    expect(chamadas[0].corpo).toEqual({ curso: 'Direito', ano: null, bio: 'Oi' });
    expect(chamadas[1].corpo).toBeInstanceOf(FormData);
  });
});

describe('mensagens, notificacoes e noticias', () => {
  test('conversas: o id e o do outro usuario e "de_mim" sai do remetente', async () => {
    const { transporte } = backFalso(() => ({
      status: 200,
      corpo: { conversas: [{ participante: autorBack, ultima_mensagem: { id: 5, remetente_id: 1, conteudo: 'oi', imagem_url: null, created_at: '2026-10-21T10:00:00Z' }, nao_lidas: 2 }] },
    }));

    const resposta = await transporte({ metodo: 'GET', caminho: '/conversas' });

    expect((resposta.corpo as { dados: unknown[] }).dados[0]).toMatchObject({ id: 2, nao_lidas: 2, ultima_mensagem: { conteudo: 'oi', de_mim: true } });
  });

  test('mensagens paginadas e video em mensagem e recusado sem chamar o back', async () => {
    const { transporte, chamadas } = backFalso(() => ({
      status: 200,
      corpo: { participante: autorBack, mensagens: { data: [{ id: 5, remetente_id: 2, conteudo: 'ola', imagem_url: null, created_at: 'x' }], current_page: 1, last_page: 2 } },
    }));

    const pagina = await transporte({ metodo: 'GET', caminho: '/conversas/2/mensagens' });
    expect(pagina.corpo).toEqual({ dados: [{ id: 5, conteudo: 'ola', midia: null, criado_em: 'x', de_mim: false }], meta: { proximo_cursor: '2' } });

    const video = await transporte({ metodo: 'POST', caminho: '/conversas/2/mensagens', corpo: { conteudo: '', midia: { tipo: 'video', url: 'file:///v.mp4' } } });
    expect(video.status).toBe(422);
    expect(chamadas).toHaveLength(1);
  });

  test('notificacoes: amizade vira "seguir"; marcar lidas vira POST', async () => {
    const { transporte, chamadas } = backFalso((r) => (r.metodo === 'GET'
      ? { status: 200, corpo: { notificacoes: [{ id: 1, tipo: 'amizade_aceita', texto: 'aceitou sua solicitação de amizade.', publicacao_id: null, lida_em: null, created_at: 'x', autor: autorBack }], nao_lidas: 1 } }
      : { status: 200, corpo: { mensagem: 'ok' } }));

    const lista = await transporte({ metodo: 'GET', caminho: '/notificacoes' });
    expect((lista.corpo as { dados: unknown[] }).dados[0]).toMatchObject({ tipo: 'seguir', lida: false, usuario: { nome: 'Bruno Lima' } });
    expect((await transporte({ metodo: 'GET', caminho: '/notificacoes/nao-lidas' })).corpo).toEqual({ dados: { total: 1 }, meta: undefined });

    await transporte({ metodo: 'PUT', caminho: '/notificacoes/lidas' });
    expect(chamadas.at(-1)).toMatchObject({ metodo: 'POST', caminho: '/notificacoes/lidas' });
  });

  test('noticias paginadas', async () => {
    const { transporte, chamadas } = backFalso(() => ({ status: 200, corpo: { data: [{ id: 1, titulo: 'T', resumo: 'R', imagem_url: null, categoria: 'Eventos', publicado_em: 'x' }], current_page: 1, last_page: 1 } }));

    const resposta = await transporte({ metodo: 'GET', caminho: '/noticias', query: { limite: 10 } });

    expect(chamadas[0].caminho).toBe('/noticias?page=1');
    expect(resposta.corpo).toEqual({ dados: [{ id: 1, titulo: 'T', resumo: 'R', imagem_url: null, categoria: 'Eventos', publicado_em: 'x' }], meta: { proximo_cursor: null } });
  });

  test('rota desconhecida responde 404', async () => {
    const { transporte } = backFalso(() => ({ status: 200, corpo: {} }));
    expect((await transporte({ metodo: 'GET', caminho: '/nao-existe' })).status).toBe(404);
  });
});
