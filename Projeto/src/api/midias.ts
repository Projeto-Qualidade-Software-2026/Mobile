import { requisitar } from './cliente';
import type { Midia } from './tipos';

// Foto ou video escolhido no aparelho, ainda nao enviado.
export interface ArquivoLocal {
  tipo: Midia['tipo'];
  uri: string;
}

// Envia o arquivo e devolve a midia com a url onde ele ficou. Usado por posts e
// mensagens: primeiro sobe o arquivo, depois o post/mensagem aponta para a url.
// PENDENTE: o back real deve receber o arquivo em multipart (o cliente hoje so
// fala JSON). No mock, que roda no proprio aparelho, basta o caminho local.
export async function enviarMidia(arquivo: ArquivoLocal): Promise<Midia> {
  const { dados } = await requisitar<Midia>({ metodo: 'POST', caminho: '/midias', corpo: arquivo });
  return dados;
}
