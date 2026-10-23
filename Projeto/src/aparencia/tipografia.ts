import type { TextStyle } from 'react-native';

import { fontes } from '@/tema';

// Estilos com estas chaves sao de texto: recebem a fonte do prototipo.
const PROPS_DE_TEXTO = ['fontSize', 'fontWeight', 'lineHeight', 'color', 'textAlign'];

// Titulos e nomes usam DM Sans (como "font-display" no prototipo); o resto, Inter.
const EH_TITULO = /^(titulo|nome|textoMarca|textoLogo|textoEditar)/i;

type Peso = keyof typeof fontes.texto;

function peso(fontWeight: TextStyle['fontWeight']): Peso {
  const numero = fontWeight === 'bold' ? 700 : Number(fontWeight ?? 400) || 400;
  if (numero >= 700) return 700;
  if (numero >= 600) return 600;
  if (numero >= 500) return 500;
  return 400;
}

// Com fonte customizada, o peso vem do arquivo da fonte (Inter_600SemiBold...), nao de
// fontWeight: manter os dois engrossa a letra de novo no Android. Por isso fontWeight sai.
function comFonte(chave: string, estilo: Record<string, unknown>): Record<string, unknown> {
  if ('fontFamily' in estilo) return estilo;
  if (!PROPS_DE_TEXTO.some((prop) => prop in estilo)) return estilo;
  const familia = EH_TITULO.test(chave) ? fontes.titulo : fontes.texto;
  const { fontWeight, ...resto } = estilo;
  return { ...resto, fontFamily: familia[peso(fontWeight as TextStyle['fontWeight'])] };
}

// Aplica as fontes do app a um conjunto de estilos (o retorno de StyleSheet.create).
export function aplicarFontes<T>(estilos: T): T {
  if (typeof estilos !== 'object' || estilos === null) return estilos;
  const saida: Record<string, unknown> = {};
  for (const [chave, valor] of Object.entries(estilos)) {
    saida[chave] =
      typeof valor === 'object' && valor !== null && !Array.isArray(valor)
        ? comFonte(chave, valor as Record<string, unknown>)
        : valor;
  }
  return saida as T;
}
