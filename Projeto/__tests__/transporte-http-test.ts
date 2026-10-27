import { criarTransporteHttp } from '@/api/transporte-http';

// Transporte HTTP do app: monta a URL do Laravel (/api), os cabecalhos e o corpo (JSON ou
// multipart) e devolve status + JSON. O fetch e trocado por um falso.

function fetchFalso(corpo: string | null = '{"ok":true}', status = 200) {
  return jest.spyOn(globalThis, 'fetch').mockResolvedValue({ status, text: async () => corpo ?? '' } as Response);
}

afterEach(() => {
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('monta a url com /api, ignora query indefinida e envia JSON com o token', async () => {
  const fetch = fetchFalso();
  const transporte = criarTransporteHttp('http://back.test///');

  const resposta = await transporte({ metodo: 'POST', caminho: '/feed', query: { page: 2, busca: 'a b', vazio: undefined }, corpo: { a: 1 }, token: '1|abc' });

  expect(resposta).toEqual({ status: 200, corpo: { ok: true } });
  const [url, opcoes] = fetch.mock.calls[0];
  expect(url).toBe('http://back.test/api/feed?page=2&busca=a%20b');
  expect(opcoes).toMatchObject({
    method: 'POST',
    body: '{"a":1}',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: 'Bearer 1|abc' },
  });
});

test('sem query, sem corpo e sem token: nada de Content-Type nem Authorization', async () => {
  const fetch = fetchFalso();
  const transporte = criarTransporteHttp('http://back.test');

  await transporte({ metodo: 'GET', caminho: '/feed', query: { so: undefined } });

  const [url, opcoes] = fetch.mock.calls[0];
  expect(url).toBe('http://back.test/api/feed');
  expect(opcoes?.body).toBeUndefined();
  expect(opcoes?.headers).toEqual({ Accept: 'application/json' });
});

test('arquivo vai em multipart: o fetch define o Content-Type com o boundary', async () => {
  const fetch = fetchFalso();
  const formulario = new FormData();
  formulario.append('conteudo', 'oi');

  await criarTransporteHttp('http://back.test')({ metodo: 'POST', caminho: '/publicacoes', corpo: formulario, token: 't' });

  const [, opcoes] = fetch.mock.calls[0];
  expect(opcoes?.body).toBe(formulario);
  expect(opcoes?.headers).toEqual({ Accept: 'application/json', Authorization: 'Bearer t' });
});

test('resposta vazia ou que nao e JSON vira corpo nulo', async () => {
  const transporte = criarTransporteHttp('http://back.test');

  fetchFalso(null, 204);
  expect(await transporte({ metodo: 'DELETE', caminho: '/x' })).toEqual({ status: 204, corpo: null });

  fetchFalso('<html>Bad Gateway</html>', 502);
  expect(await transporte({ metodo: 'GET', caminho: '/x' })).toEqual({ status: 502, corpo: null });
});

test('JSON demora 15 s para cancelar; upload em multipart tem 120 s (foto e video)', async () => {
  jest.useFakeTimers();
  const sinais: AbortSignal[] = [];
  jest.spyOn(globalThis, 'fetch').mockImplementation(
    (_url, opcoes) =>
      new Promise((_resolve, rejeitar) => {
        const sinal = opcoes!.signal as AbortSignal;
        sinais.push(sinal);
        sinal.addEventListener('abort', () => rejeitar(new Error('abortado')));
      }),
  );
  const transporte = criarTransporteHttp('http://back.test');

  const json = transporte({ metodo: 'GET', caminho: '/feed' });
  const jsonRejeitado = expect(json).rejects.toThrow('abortado');
  await jest.advanceTimersByTimeAsync(15_000);
  await jsonRejeitado;
  expect(sinais[0].aborted).toBe(true);

  const upload = transporte({ metodo: 'POST', caminho: '/publicacoes', corpo: new FormData() });
  const uploadRejeitado = expect(upload).rejects.toThrow('abortado');
  await jest.advanceTimersByTimeAsync(60_000);
  expect(sinais[1].aborted).toBe(false);
  await jest.advanceTimersByTimeAsync(60_000);
  await uploadRejeitado;
  expect(sinais[1].aborted).toBe(true);
});
