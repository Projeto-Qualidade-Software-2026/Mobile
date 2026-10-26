import { useEffect, type Dispatch, type SetStateAction } from 'react';

import { api, type EstadoCurtida, type Post } from '@/api';

// O mesmo post pode estar em varias telas ao mesmo tempo (feed, perfil, post aberto).
// Toda mudanca passa por aqui e chega a todas elas.

type Atualizar = (post: Post) => Post;
type Ouvinte = (id: number, atualizar: Atualizar) => void;

const ouvintes = new Set<Ouvinte>();

// Posts entregues a tela de post aberto. Nao ha GET /postagens/{id} no contrato:
// a tela so consegue mostrar um post que veio de uma lista.
const lembrados = new Map<number, Post>();

export function lembrarPost(post: Post): void {
  lembrados.set(post.id, post);
}

export function postLembrado(id: number): Post | null {
  return lembrados.get(id) ?? null;
}

export function alterarPost(id: number, atualizar: Atualizar): void {
  const lembrado = lembrados.get(id);
  if (lembrado) lembrados.set(id, atualizar(lembrado));
  ouvintes.forEach((ouvinte) => ouvinte(id, atualizar));
}

export function aoAlterarPost(ouvinte: Ouvinte): () => void {
  ouvintes.add(ouvinte);
  return () => ouvintes.delete(ouvinte);
}

type OuvinteRemocao = (id: number) => void;
const ouvintesRemocao = new Set<OuvinteRemocao>();

// Post apagado (pelo autor): sai de todas as listas abertas.
export function removerPost(id: number): void {
  lembrados.delete(id);
  ouvintesRemocao.forEach((ouvinte) => ouvinte(id));
}

export function aoRemoverPost(ouvinte: OuvinteRemocao): () => void {
  ouvintesRemocao.add(ouvinte);
  return () => ouvintesRemocao.delete(ouvinte);
}

// Apaga no servidor e tira o post de todas as telas.
export async function apagarPost(id: number): Promise<void> {
  await api.posts.apagar(id);
  removerPost(id);
}

// Mantem uma lista de posts da tela em dia com as mudancas feitas em qualquer tela.
export function useSincronizarPosts(setPosts: Dispatch<SetStateAction<Post[]>>): void {
  useEffect(() => {
    const pararAlteracoes = aoAlterarPost((id, atualizar) =>
      setPosts((atuais) => atuais.map((p) => (p.id === id ? atualizar(p) : p))),
    );
    const pararRemocoes = aoRemoverPost((id) => setPosts((atuais) => atuais.filter((p) => p.id !== id)));
    return () => {
      pararAlteracoes();
      pararRemocoes();
    };
  }, [setPosts]);
}

export function contarComentario(postId: number): void {
  alterarPost(postId, (p) => ({ ...p, comentarios: p.comentarios + 1 }));
}

// Curtida otimista: a tela muda na hora e o servidor confirma depois.
// Em falha, volta ao ultimo estado que o servidor confirmou.

// Ultimo estado confirmado pelo servidor, por post (so dos que ja foram tocados).
const confirmados = new Map<number, EstadoCurtida>();
// Numero do toque mais recente por post: so a resposta dele mexe na tela.
const ultimos = new Map<number, number>();

function aplicar(id: number, estado: EstadoCurtida) {
  alterarPost(id, (p) => ({ ...p, ...estado }));
}

export async function alternarCurtida(post: Post): Promise<void> {
  const { id } = post;
  if (!confirmados.has(id)) {
    confirmados.set(id, { curtidas: post.curtidas, curtido_por_mim: post.curtido_por_mim });
  }

  const curtir = !post.curtido_por_mim;
  aplicar(id, { curtido_por_mim: curtir, curtidas: post.curtidas + (curtir ? 1 : -1) });

  const meu = (ultimos.get(id) ?? 0) + 1;
  ultimos.set(id, meu);
  const atual = () => ultimos.get(id) === meu;

  try {
    const estado = await (curtir ? api.posts.curtir(id) : api.posts.descurtir(id));
    confirmados.set(id, estado);
    if (atual()) aplicar(id, estado);
  } catch {
    const confirmado = confirmados.get(id);
    if (atual() && confirmado) aplicar(id, confirmado);
  }
}

// Uma recarga de lista traz o estado do servidor; o que estava guardado deixa de valer.
export function esquecerCurtidas(): void {
  confirmados.clear();
}
