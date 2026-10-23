import { requisitar } from './cliente';
import type { Amizade, Usuario, UsuarioAmizade } from './tipos';

// O back ainda nao tem busca de usuarios: a solicitacao vai pelo id numerico.
export async function enviarSolicitacao(destinatarioId: number): Promise<Amizade> {
  const { amizade } = await requisitar<{ amizade: Amizade }>({
    metodo: 'POST',
    caminho: '/amizades',
    corpo: { destinatario_id: destinatarioId },
  });
  return amizade;
}

export async function aceitar(amizadeId: number): Promise<Amizade> {
  const { amizade } = await requisitar<{ amizade: Amizade }>({
    metodo: 'POST',
    caminho: `/amizades/${amizadeId}/aceitar`,
  });
  return amizade;
}

// Solicitacoes pendentes que o usuario recebeu (com o solicitante carregado).
export async function solicitacoesRecebidas(): Promise<Amizade[]> {
  const { solicitacoes } = await requisitar<{ solicitacoes: Amizade[] }>({
    metodo: 'GET',
    caminho: '/amizades/solicitacoes',
  });
  return solicitacoes;
}

// Amizades aceitas (com solicitante e destinatario carregados).
export async function listar(): Promise<Amizade[]> {
  const { amizades } = await requisitar<{ amizades: Amizade[] }>({
    metodo: 'GET',
    caminho: '/amizades',
  });
  return amizades;
}

// Numa amizade aceita, o "amigo" e o lado que nao e o usuario logado.
export function amigoDe(amizade: Amizade, eu: Pick<Usuario, 'id'>): UsuarioAmizade | undefined {
  return amizade.solicitante_id === eu.id ? amizade.destinatario : amizade.solicitante;
}
