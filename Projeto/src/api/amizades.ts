import { requisitar } from './cliente';
import type { Amizade, Usuario, UsuarioAmizade } from './tipos';

// O destinatario se acha pela busca (api.usuarios.buscar) ou pelo perfil dele.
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

// Quem recebeu recusa: a solicitacao some e pode ser enviada de novo no futuro.
export async function recusar(amizadeId: number): Promise<void> {
  await requisitar<{ mensagem: string }>({ metodo: 'POST', caminho: `/amizades/${amizadeId}/recusar` });
}

// Quem enviou cancela a solicitacao pendente; qualquer um dos dois desfaz a amizade aceita.
export async function remover(amizadeId: number): Promise<void> {
  await requisitar<{ mensagem: string }>({ metodo: 'DELETE', caminho: `/amizades/${amizadeId}` });
}

// Solicitacoes pendentes que o usuario enviou (com o destinatario carregado).
export async function solicitacoesEnviadas(): Promise<Amizade[]> {
  const { solicitacoes } = await requisitar<{ solicitacoes: Amizade[] }>({
    metodo: 'GET',
    caminho: '/amizades/enviadas',
  });
  return solicitacoes;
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
