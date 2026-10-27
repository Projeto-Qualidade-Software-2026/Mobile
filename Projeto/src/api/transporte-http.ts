import type { Query, Transporte } from './transporte';

const TIMEOUT_MS = 15_000;
// Foto e video sobem em multipart (ate 50 MB) e a maquina do back pode estar ligando:
// 15 s derrubava o envio de quem esta no 4G.
const TIMEOUT_UPLOAD_MS = 120_000;

function montarQuery(query?: Query): string {
  if (!query) return '';
  const partes = Object.entries(query)
    .filter(([, valor]) => valor !== undefined)
    .map(([chave, valor]) => `${encodeURIComponent(chave)}=${encodeURIComponent(String(valor))}`);
  return partes.length ? `?${partes.join('&')}` : '';
}

export function criarTransporteHttp(baseUrl: string): Transporte {
  // Rotas do Laravel ficam em /api (routes/api.php).
  const raiz = `${baseUrl.replace(/\/+$/, '')}/api`;

  return async ({ metodo, caminho, query, corpo, token }) => {
    const headers: Record<string, string> = { Accept: 'application/json' };
    // Arquivos vao como multipart: o fetch monta o Content-Type com o boundary.
    const ehFormulario = typeof FormData !== 'undefined' && corpo instanceof FormData;
    if (corpo !== undefined && !ehFormulario) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = `Bearer ${token}`;

    const controle = new AbortController();
    const timeout = setTimeout(() => controle.abort(), ehFormulario ? TIMEOUT_UPLOAD_MS : TIMEOUT_MS);
    try {
      const resposta = await fetch(`${raiz}${caminho}${montarQuery(query)}`, {
        method: metodo,
        headers,
        body: corpo === undefined ? undefined : ehFormulario ? (corpo as FormData) : JSON.stringify(corpo),
        signal: controle.signal,
      });
      const texto = await resposta.text();
      let json: unknown = null;
      if (texto) {
        try {
          json = JSON.parse(texto);
        } catch {
          json = null;
        }
      }
      return { status: resposta.status, corpo: json };
    } finally {
      clearTimeout(timeout);
    }
  };
}
