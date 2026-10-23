// Identidade visual do prototipo do Figma (TPost): azul #1B6BB5, azul-marinho #0A2A5E
// e fundos azulados; no escuro, azul-marinho profundo.

export const coresClaras = {
  fundo: '#FFFFFF',
  texto: '#1A1A2E',
  textoSecundario: '#64748B',
  borda: '#E2EAF4',
  // Fundo de botoes e baloes (texto branco por cima).
  primaria: '#1B6BB5',
  sobrePrimaria: '#FFFFFF',
  // Texto, icones e contornos em azul sobre o fundo (links, aba ativa).
  destaque: '#1B6BB5',
  erro: '#DC2626',
  fundoErro: '#FEF2F2',
  sombra: 'rgba(0, 0, 0, 0.45)',
  // Campos, baloes de comentario e de mensagem recebida.
  fundoComentario: '#F4F7FB',
  curtida: '#EF4444',
  // Bolinha com numero sobre um icone (ex.: nao lidas na aba Mensagens).
  contador: '#EF4444',
  // Linha ainda nao lida (ex.: notificacao nova).
  fundoDestaque: '#F0F6FF',
  // Azul-marinho da marca TPost (quadrado do logo, titulos e nomes em destaque).
  marca: '#0A2A5E',
  textoMarca: '#0A2A5E',
  // Selo do curso ("Direito", "Docente"), como no prototipo.
  fundoSelo: '#E8F0F8',
  textoSelo: '#1B6BB5',
};

export type Cores = typeof coresClaras;

export const coresEscuras: Cores = {
  fundo: '#0C1726',
  texto: '#E8F0F8',
  textoSecundario: '#8DA2BA',
  borda: '#1A2E48',
  primaria: '#1B6BB5',
  sobrePrimaria: '#FFFFFF',
  // O azul forte e escuro demais para texto sobre o fundo escuro: o prototipo usa este.
  destaque: '#7BB5E8',
  erro: '#F87171',
  fundoErro: '#3A1D1D',
  sombra: 'rgba(0, 0, 0, 0.6)',
  // Mais claro que o fundo (#0C1726): o #0A1525 do prototipo quase sumia nele.
  fundoComentario: '#172840',
  curtida: '#F87171',
  contador: '#EF4444',
  fundoDestaque: '#0A1A30',
  marca: '#0A2A5E',
  textoMarca: '#E8F0F8',
  fundoSelo: '#0A2040',
  textoSelo: '#7BB5E8',
};

// Fontes do prototipo: Inter no texto e DM Sans nos titulos e nomes. Cada peso e um
// arquivo; os nomes sao os registrados ao carregar (src/app/_layout.tsx).
export const fontes = {
  texto: {
    400: 'Inter_400Regular',
    500: 'Inter_500Medium',
    600: 'Inter_600SemiBold',
    700: 'Inter_700Bold',
  },
  titulo: {
    400: 'DMSans_500Medium',
    500: 'DMSans_500Medium',
    600: 'DMSans_600SemiBold',
    700: 'DMSans_700Bold',
  },
} as const;
