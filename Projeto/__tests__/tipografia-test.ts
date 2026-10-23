import { aplicarFontes } from '@/aparencia/tipografia';

describe('aplicarFontes', () => {
  test('texto comum usa Inter no peso pedido e perde o fontWeight', () => {
    const estilos = aplicarFontes({
      corpo: { fontSize: 14, color: '#000' },
      link: { color: '#00F', fontWeight: '600' as const },
      negrito: { fontWeight: 'bold' as const },
    });
    expect(estilos.corpo).toEqual({ fontSize: 14, color: '#000', fontFamily: 'Inter_400Regular' });
    expect(estilos.link).toEqual({ color: '#00F', fontFamily: 'Inter_600SemiBold' });
    expect(estilos.negrito).toEqual({ fontFamily: 'Inter_700Bold' });
  });

  test('titulos e nomes usam DM Sans, como o "font-display" do prototipo', () => {
    // A fonte entra em tempo de execucao; o tipo de entrada nao a conhece.
    const estilos = aplicarFontes({
      titulo: { fontSize: 17, fontWeight: '700' as const },
      tituloSecao: { fontSize: 14, fontWeight: '700' as const },
      nome: { fontSize: 15, fontWeight: '600' as const },
      textoMarca: { color: '#0A2A5E' },
    }) as Record<string, { fontFamily?: string }>;
    expect(estilos.titulo.fontFamily).toBe('DMSans_700Bold');
    expect(estilos.tituloSecao.fontFamily).toBe('DMSans_700Bold');
    expect(estilos.nome.fontFamily).toBe('DMSans_600SemiBold');
    expect(estilos.textoMarca.fontFamily).toBe('DMSans_500Medium');
  });

  test('estilos que nao sao de texto e fontes ja escolhidas ficam como estao', () => {
    const caixa = { flex: 1, padding: 16, backgroundColor: '#FFF' };
    const escolhida = { fontFamily: 'Outra', fontWeight: '700' as const };
    const estilos = aplicarFontes({ caixa, escolhida });
    expect(estilos.caixa).toBe(caixa);
    expect(estilos.escolhida).toBe(escolhida);
  });
});
