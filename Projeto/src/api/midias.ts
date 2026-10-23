import { ehEnvelope, requisitar } from './cliente';
import type { Midia, RespostaSucesso } from './tipos';

// Foto ou video escolhido no aparelho, ainda nao enviado.
export interface ArquivoLocal {
  tipo: Midia['tipo'];
  uri: string;
}

// Envia o arquivo e devolve a midia com a url onde ele ficou. Usado por posts,
// mensagens e foto de perfil: primeiro sobe o arquivo, depois quem usa aponta para a url.
// PENDENTE: rota simulada. O back real deve receber o arquivo em multipart (o cliente
// hoje so fala JSON). No mock, que roda no proprio aparelho, basta o caminho local.
export async function enviarMidia(arquivo: ArquivoLocal): Promise<Midia> {
  const { dados } = await requisitar<RespostaSucesso<Midia>>(
    { metodo: 'POST', caminho: '/midias', corpo: arquivo, simulada: true },
    ehEnvelope,
  );
  return dados;
}
