import { Platform } from 'react-native';

import { criarTransporteBack } from '@/api/traducao-back';
import type { Requisicao, RespostaBruta } from '@/api/transporte';

// Rotas da traducao que os testes de traducao-back-test nao exercitam: caminhos de erro,
// conversa nova com um amigo, comentarios, notificacoes e o envio de arquivos em multipart.

const autorBack = { id: 2, name: 'Bruno Lima', identificador_publico: 'brunolima', curso: 'Engenharia Civil', avatar_url: null };
const postBack = { id: 1, conteudo: 'oi', created_at: 'x', imagem_url: null, video_url: null, curtidas_count: 0, comentarios_count: 0, curtido_por_mim: false, usuario: autorBack };
const mensagemBack = { id: 5, remetente_id: 1, conteudo: 'oi', imagem_url: null, created_at: 'x' };

function backFalso(responder: (r: Requisicao) => RespostaBruta) {
  const chamadas: Requisicao[] = [];
  const http = jest.fn(async (r: Requisicao) => {
    chamadas.push(r);
    return responder(r);
  });
  return { transporte: criarTransporteBack('http://back.test', http), chamadas };
}

const falhando = (status: number, corpo: unknown = null) => backFalso(() => ({ status, corpo }));
const corpoDe = (resposta: RespostaBruta) => resposta.corpo as { dados?: unknown; erro?: { codigo: string; mensagem: string } };

// No celular o arquivo entra no FormData como { uri, name, type }; o espiao guarda cada append
// para os testes conferirem o campo, o nome e o tipo que o back vai receber.
type Anexo = { campo: string; valor: unknown };
let anexos: Anexo[] = [];

beforeEach(() => {
  anexos = [];
  const original = FormData.prototype.append as (this: FormData, campo: string, valor: string | Blob) => void;
  jest.spyOn(FormData.prototype, 'append').mockImplementation(function (this: FormData, campo: string, valor: string | Blob) {
    anexos.push({ campo, valor });
    return original.call(this, campo, typeof valor === 'string' ? valor : new Blob([]));
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('erros do back viram o formato do app', () => {
  test('sem corpo, usa a mensagem padrao e o codigo erro_servidor', async () => {
    const resposta = await falhando(500).transporte({ metodo: 'GET', caminho: '/feed' });
    expect(resposta).toEqual({ status: 500, corpo: { erro: { codigo: 'erro_servidor', mensagem: 'Algo deu errado. Tente novamente.' } } });
  });

  test('usa "message" quando o back nao manda "mensagem"', async () => {
    const resposta = await falhando(500, { message: 'Server Error' }).transporte({ metodo: 'GET', caminho: '/feed' });
    expect(corpoDe(resposta).erro?.mensagem).toBe('Server Error');
  });

  test('404 de uma publicacao vira nao_encontrado', async () => {
    const resposta = await falhando(404, { mensagem: 'Publicação não encontrada.' }).transporte({ metodo: 'GET', caminho: '/postagens/9' });
    expect(corpoDe(resposta).erro).toEqual({ codigo: 'nao_encontrado', mensagem: 'Publicação não encontrada.' });
  });
});

describe('publicacoes e comentarios', () => {
  test('busca uma publicacao pelo id', async () => {
    const { transporte, chamadas } = backFalso(() => ({ status: 200, corpo: { publicacao: postBack } }));
    const resposta = await transporte({ metodo: 'GET', caminho: '/postagens/1' });
    expect(chamadas[0]).toMatchObject({ metodo: 'GET', caminho: '/publicacoes/1' });
    expect(corpoDe(resposta).dados).toMatchObject({ id: 1, midia: null });
  });

  test('apagar e descurtir vao para as rotas do back; erro volta traduzido', async () => {
    const { transporte, chamadas } = backFalso((r) => (r.metodo === 'DELETE' && r.caminho.endsWith('/curtida')
      ? { status: 200, corpo: { curtidas: 0, curtido_por_mim: false } }
      : { status: 200, corpo: {} }));

    expect(corpoDe(await transporte({ metodo: 'DELETE', caminho: '/postagens/3' })).dados).toEqual({ apagado: true });
    expect(corpoDe(await transporte({ metodo: 'DELETE', caminho: '/postagens/3/curtida' })).dados).toEqual({ curtidas: 0, curtido_por_mim: false });
    expect(chamadas.map((c) => `${c.metodo} ${c.caminho}`)).toEqual(['DELETE /publicacoes/3', 'DELETE /publicacoes/3/curtida']);

    expect((await falhando(403).transporte({ metodo: 'DELETE', caminho: '/postagens/3/curtida' })).status).toBe(403);
    expect((await falhando(403).transporte({ metodo: 'PUT', caminho: '/postagens/3/curtida' })).status).toBe(403);
    expect((await falhando(404).transporte({ metodo: 'GET', caminho: '/postagens/3' })).status).toBe(404);
  });

  test('comentarios: lista numa pagina so e cria com 201', async () => {
    const comentario = { id: 4, conteudo: 'legal', created_at: 'x', usuario: autorBack };
    const { transporte, chamadas } = backFalso((r) => (r.metodo === 'GET'
      ? { status: 200, corpo: { comentarios: [comentario] } }
      : { status: 201, corpo: { comentario } }));

    const lista = await transporte({ metodo: 'GET', caminho: '/postagens/1/comentarios' });
    expect(lista.corpo).toEqual({ dados: [{ id: 4, autor: expect.objectContaining({ nome: 'Bruno Lima' }), conteudo: 'legal', criado_em: 'x' }], meta: { proximo_cursor: null } });

    const criado = await transporte({ metodo: 'POST', caminho: '/postagens/1/comentarios', corpo: { conteudo: 'legal' } });
    expect(criado.status).toBe(201);
    expect(chamadas[1]).toMatchObject({ metodo: 'POST', caminho: '/publicacoes/1/comentarios', corpo: { conteudo: 'legal' } });

    expect((await falhando(404).transporte({ metodo: 'GET', caminho: '/postagens/1/comentarios' })).status).toBe(404);
    expect((await falhando(422, { errors: { conteudo: ['Escreva algo.'] } }).transporte({ metodo: 'POST', caminho: '/postagens/1/comentarios', corpo: {} })).status).toBe(422);
  });

  test('postagem sem midia vai em JSON e com video usa o campo "video"', async () => {
    const { transporte, chamadas } = backFalso(() => ({ status: 201, corpo: { publicacao: postBack } }));

    await transporte({ metodo: 'POST', caminho: '/postagens', corpo: { conteudo: 'so texto' } });
    expect(chamadas[0].corpo).toEqual({ conteudo: 'so texto' });

    await transporte({ metodo: 'POST', caminho: '/postagens', corpo: { conteudo: '', midia: { tipo: 'video', url: 'file:///clipe.MOV?x=1' } } });
    expect(anexos).toEqual([
      { campo: 'conteudo', valor: '' },
      { campo: 'video', valor: { uri: 'file:///clipe.MOV?x=1', name: 'video.mov', type: 'video/quicktime' } },
    ]);

    // Sem extensao conhecida: imagem vira jpeg e video vira mp4.
    anexos = [];
    await transporte({ metodo: 'POST', caminho: '/postagens', corpo: { conteudo: 'a', midia: { tipo: 'imagem', url: 'file:///sem-extensao' } } });
    expect(anexos[1]).toEqual({ campo: 'imagem', valor: { uri: 'file:///sem-extensao', name: 'imagem.jpg', type: 'image/jpeg' } });
    anexos = [];
    await transporte({ metodo: 'POST', caminho: '/postagens', corpo: { conteudo: 'a', midia: { tipo: 'video', url: 'file:///sem-extensao' } } });
    expect(anexos[1]).toEqual({ campo: 'video', valor: { uri: 'file:///sem-extensao', name: 'video.mp4', type: 'video/mp4' } });
  });

  test('na web o arquivo escolhido (blob:) vira File antes de subir', async () => {
    const blob = new Blob(['x'], { type: 'image/png' });
    const buscar = jest.spyOn(globalThis, 'fetch').mockResolvedValue({ blob: async () => blob } as Response);
    jest.replaceProperty(Platform, 'OS', 'web');
    const { transporte } = backFalso(() => ({ status: 201, corpo: { publicacao: postBack } }));

    await transporte({ metodo: 'POST', caminho: '/postagens', corpo: { conteudo: 'web', midia: { tipo: 'imagem', url: 'blob:http://localhost/abc' } } });

    expect(buscar).toHaveBeenCalledWith('blob:http://localhost/abc');
    const arquivo = anexos.find((a) => a.campo === 'imagem')!.valor as File;
    expect(arquivo).toBeInstanceOf(File);
    expect(arquivo.type).toBe('image/png');
    // O nome vem da extensao da url (blob: nao tem); o tipo certo vem do blob.
    expect(arquivo.name).toBe('imagem.jpg');
  });
});

describe('perfil', () => {
  const usuario = { id: 1, nome: 'Ana', identificador_publico: 'ana', curso: null, ano: null, bio: null, avatar_url: null, total_publicacoes: 0, total_amigos: 0, amizade: 'eu_mesmo', amizade_id: null };

  test('publicacoes de um usuario paginadas; 404 vira usuario_nao_encontrado', async () => {
    const { transporte, chamadas } = backFalso(() => ({ status: 200, corpo: { data: [postBack], current_page: 1, last_page: 2 } }));
    const resposta = await transporte({ metodo: 'GET', caminho: '/usuarios/ana/postagens', query: { cursor: '1' } });
    expect(chamadas[0].caminho).toBe('/usuarios/ana/publicacoes?page=1');
    expect(corpoDe(resposta).dados).toHaveLength(1);

    const ausente = await falhando(404, { mensagem: 'Usuário não encontrado.' }).transporte({ metodo: 'GET', caminho: '/usuarios/x/postagens' });
    expect(corpoDe(ausente).erro?.codigo).toBe('usuario_nao_encontrado');
  });

  test('editar perfil sem foto nova (url remota) nao sobe arquivo', async () => {
    const { transporte, chamadas } = backFalso((r) => (r.caminho === '/usuarios/ana'
      ? { status: 200, corpo: { usuario } }
      : { status: 200, corpo: { usuario: { identificador_publico: 'ana' } } }));

    await transporte({ metodo: 'PUT', caminho: '/usuarios/me', corpo: { bio: 'oi', avatar_url: 'https://cdn.test/eu.jpg' } });
    await transporte({ metodo: 'PUT', caminho: '/usuarios/me', corpo: {} });

    expect(chamadas.map((c) => c.caminho)).toEqual(['/perfil', '/usuarios/ana', '/perfil', '/usuarios/ana']);
    expect(chamadas[2].corpo).toEqual({ curso: null, ano: null, bio: null });
  });

  test('editar perfil: falha em cada etapa volta traduzida', async () => {
    const falhaEm = (caminho: string) => backFalso((r) => (r.caminho === caminho
      ? { status: 422, corpo: { errors: { bio: ['Muito longa.'] } } }
      : { status: 200, corpo: { usuario: { identificador_publico: 'ana' } } }));
    const corpo = { bio: 'oi', avatar_url: 'file:///eu.png' };

    for (const caminho of ['/perfil', '/perfil/foto', '/usuarios/ana']) {
      const resposta = await falhaEm(caminho).transporte({ metodo: 'PUT', caminho: '/usuarios/me', corpo });
      expect(corpoDe(resposta).erro).toEqual({ codigo: 'dados_invalidos', mensagem: 'Muito longa.' });
    }
  });

  test('perfil de outro usuario sem curso, ano e bio', async () => {
    const { transporte } = backFalso(() => ({ status: 200, corpo: { usuario: { ...usuario, amizade: 'nenhuma', total_amigos: undefined } } }));
    const resposta = await transporte({ metodo: 'GET', caminho: '/usuarios/ana' });
    expect(corpoDe(resposta).dados).toMatchObject({ curso: null, ano: null, bio: '', amigos: 0, seguidores: 0, seguindo: 0 });
  });
});

describe('mensagens', () => {
  const pagina = (data: unknown[]) => ({ participante: autorBack, mensagens: { data, current_page: 1, last_page: 1 } });

  test('conversas: nao lidas somam e lista vazia/erro sao tratados', async () => {
    const { transporte } = backFalso(() => ({ status: 200, corpo: { conversas: [{ nao_lidas: 2 }, { nao_lidas: 3 }] } }));
    expect(corpoDe(await transporte({ metodo: 'GET', caminho: '/conversas/nao-lidas' })).dados).toEqual({ total: 5 });

    expect((await falhando(500).transporte({ metodo: 'GET', caminho: '/conversas' })).status).toBe(500);
    expect((await falhando(500).transporte({ metodo: 'GET', caminho: '/conversas/nao-lidas' })).status).toBe(500);
  });

  test('conversa sem ultima mensagem (ou sem nenhuma conversa) vem com ultima_mensagem nula', async () => {
    const { transporte } = backFalso(() => ({
      status: 200,
      corpo: { conversas: [{ participante: autorBack, ultima_mensagem: null, nao_lidas: 0 }] },
    }));
    expect(corpoDe(await transporte({ metodo: 'GET', caminho: '/conversas' })).dados).toEqual([expect.objectContaining({ id: 2, ultima_mensagem: null })]);
  });

  test('comecar conversa com um amigo: /conversas/com/{id} responde como /conversas/{id}', async () => {
    const { transporte, chamadas } = backFalso(() => ({ status: 200, corpo: pagina([]) }));

    const vazia = await transporte({ metodo: 'GET', caminho: '/conversas/com/2' });
    expect(chamadas[0]).toMatchObject({ metodo: 'GET', caminho: '/conversas/2?page=1' });
    expect(corpoDe(vazia).dados).toEqual({ id: 2, participante: expect.objectContaining({ nome: 'Bruno Lima' }), ultima_mensagem: null, nao_lidas: 0 });

    const { transporte: comMensagem } = backFalso(() => ({ status: 200, corpo: pagina([mensagemBack]) }));
    const aberta = await comMensagem({ metodo: 'GET', caminho: '/conversas/2' });
    expect(corpoDe(aberta).dados).toMatchObject({ id: 2, ultima_mensagem: { conteudo: 'oi', de_mim: true } });

    const naoAmigo = await falhando(403, { mensagem: 'Você só pode enviar mensagens para seus amigos.' }).transporte({ metodo: 'GET', caminho: '/conversas/com/9' });
    expect(corpoDe(naoAmigo).erro).toEqual({ codigo: 'acesso_negado', mensagem: 'Você só pode enviar mensagens para seus amigos.' });
    const ausente = await falhando(404, { mensagem: 'Usuário não encontrado.' }).transporte({ metodo: 'GET', caminho: '/conversas/com/99' });
    expect(corpoDe(ausente).erro?.codigo).toBe('conversa_nao_encontrada');
  });

  test('listar mensagens falha com conversa_nao_encontrada', async () => {
    const resposta = await falhando(404, { mensagem: 'Usuário não encontrado.' }).transporte({ metodo: 'GET', caminho: '/conversas/9/mensagens' });
    expect(corpoDe(resposta).erro?.codigo).toBe('conversa_nao_encontrada');
  });

  test('enviar: texto em JSON, foto em multipart e erro traduzido', async () => {
    const { transporte, chamadas } = backFalso(() => ({ status: 201, corpo: { enviada: mensagemBack } }));

    const texto = await transporte({ metodo: 'POST', caminho: '/conversas/2/mensagens', corpo: { conteudo: 'oi' } });
    expect(chamadas[0]).toMatchObject({ metodo: 'POST', caminho: '/conversas/2/mensagens', corpo: { conteudo: 'oi' } });
    expect(texto.status).toBe(201);
    expect(corpoDe(texto).dados).toMatchObject({ id: 5, conteudo: 'oi', de_mim: true });

    await transporte({ metodo: 'POST', caminho: '/conversas/2/mensagens', corpo: { conteudo: '', midia: { tipo: 'imagem', url: 'file:///foto.webp' } } });
    expect(anexos).toEqual([{ campo: 'imagem', valor: { uri: 'file:///foto.webp', name: 'imagem.webp', type: 'image/webp' } }]);

    anexos = [];
    await transporte({ metodo: 'POST', caminho: '/conversas/2/mensagens', corpo: { conteudo: 'com legenda', midia: { tipo: 'imagem', url: 'file:///foto.png' } } });
    expect(anexos.map((a) => a.campo)).toEqual(['conteudo', 'imagem']);
    expect(chamadas[2].corpo).toBeInstanceOf(FormData);

    const recusada = await falhando(403, { mensagem: 'Você só pode enviar mensagens para seus amigos.' }).transporte({ metodo: 'POST', caminho: '/conversas/2/mensagens', corpo: { conteudo: 'oi' } });
    expect(recusada.status).toBe(403);
  });

  test('marcar como lida abre a conversa no back', async () => {
    const { transporte, chamadas } = backFalso(() => ({ status: 200, corpo: pagina([]) }));
    expect(corpoDe(await transporte({ metodo: 'PUT', caminho: '/conversas/2/lida' })).dados).toEqual({ nao_lidas: 0 });
    expect(chamadas[0].caminho).toBe('/conversas/2?page=1');
    expect((await falhando(404).transporte({ metodo: 'PUT', caminho: '/conversas/2/lida' })).status).toBe(404);
  });
});

describe('noticias e notificacoes', () => {
  test('notificacoes: marcar uma como lida e falhas de cada rota', async () => {
    const { transporte, chamadas } = backFalso(() => ({ status: 200, corpo: { mensagem: 'ok' } }));
    expect(corpoDe(await transporte({ metodo: 'PUT', caminho: '/notificacoes/7/lida' })).dados).toEqual({ lida: true });
    expect(corpoDe(await transporte({ metodo: 'PUT', caminho: '/notificacoes/lidas' })).dados).toEqual({ nao_lidas: 0 });
    expect(chamadas.map((c) => `${c.metodo} ${c.caminho}`)).toEqual(['POST /notificacoes/7/lida', 'POST /notificacoes/lidas']);

    for (const [metodo, caminho] of [['GET', '/notificacoes'], ['GET', '/notificacoes/nao-lidas'], ['PUT', '/notificacoes/lidas'], ['PUT', '/notificacoes/7/lida'], ['GET', '/noticias'], ['GET', '/feed']] as const) {
      expect((await falhando(500).transporte({ metodo, caminho })).status).toBe(500);
    }
  });

  test('notificacao de curtida mantem o tipo e traz o post', async () => {
    const { transporte } = backFalso(() => ({
      status: 200,
      corpo: { notificacoes: [{ id: 1, tipo: 'curtida', texto: 'curtiu', publicacao_id: 8, lida_em: 'x', created_at: 'x', autor: autorBack }], nao_lidas: 0 },
    }));
    const resposta = await transporte({ metodo: 'GET', caminho: '/notificacoes' });
    expect((corpoDe(resposta).dados as unknown[])[0]).toMatchObject({ tipo: 'curtida', lida: true, post_id: 8 });
  });
});
