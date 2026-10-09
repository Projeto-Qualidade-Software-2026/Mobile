import { useCallback, useRef, type Dispatch, type SetStateAction } from 'react';

import { api, type EstadoCurtida, type Post } from '@/api';

// Curtida otimista: a tela muda na hora e o servidor confirma depois.
// Em falha, volta ao ultimo estado que o servidor confirmou.
export function useCurtidas(setPosts: Dispatch<SetStateAction<Post[]>>) {
  // Ultimo estado confirmado pelo servidor, por post (so dos que ja foram tocados).
  const confirmados = useRef(new Map<number, EstadoCurtida>());
  // Numero do toque mais recente por post: so a resposta dele mexe na tela.
  const ultimos = useRef(new Map<number, number>());

  const aplicar = useCallback(
    (id: number, estado: EstadoCurtida) =>
      setPosts((atuais) => atuais.map((p) => (p.id === id ? { ...p, ...estado } : p))),
    [setPosts],
  );

  const alternar = useCallback(
    async (post: Post) => {
      const { id } = post;
      if (!confirmados.current.has(id)) {
        confirmados.current.set(id, {
          curtidas: post.curtidas,
          curtido_por_mim: post.curtido_por_mim,
        });
      }

      const curtir = !post.curtido_por_mim;
      aplicar(id, { curtido_por_mim: curtir, curtidas: post.curtidas + (curtir ? 1 : -1) });

      const meu = (ultimos.current.get(id) ?? 0) + 1;
      ultimos.current.set(id, meu);
      const atual = () => ultimos.current.get(id) === meu;

      try {
        const estado = await (curtir ? api.posts.curtir(id) : api.posts.descurtir(id));
        confirmados.current.set(id, estado);
        if (atual()) aplicar(id, estado);
      } catch {
        const confirmado = confirmados.current.get(id);
        if (atual() && confirmado) aplicar(id, confirmado);
      }
    },
    [aplicar],
  );

  // Uma recarga do feed traz o estado do servidor; o que estava guardado deixa de valer.
  const esquecer = useCallback(() => {
    confirmados.current.clear();
  }, []);

  return { alternar, esquecer };
}
