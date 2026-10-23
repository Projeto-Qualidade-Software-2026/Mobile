import { useSyncExternalStore } from 'react';

// Numero compartilhado entre telas (ex.: nao lidas no icone e na lista).
// `buscar` pergunta ao servidor; falha (ex.: sem rede) mantem o numero que ja estava.
export function criarContador(buscar: () => Promise<number>) {
  let valor = 0;
  const ouvintes = new Set<() => void>();

  function definir(novo: number) {
    const limpo = Math.max(0, novo);
    if (limpo === valor) return;
    valor = limpo;
    ouvintes.forEach((ouvinte) => ouvinte());
  }

  async function atualizar() {
    try {
      definir(await buscar());
    } catch {}
  }

  function assinar(ouvinte: () => void) {
    ouvintes.add(ouvinte);
    return () => {
      ouvintes.delete(ouvinte);
    };
  }

  function useValor(): number {
    return useSyncExternalStore(assinar, () => valor);
  }

  return { definir, atualizar, useValor };
}
