import { formatarContagem, tempoRelativo } from '@/lib/formatacao';

describe('tempoRelativo', () => {
  const agora = new Date('2026-09-23T15:00:00Z');
  const antes = (ms: number) => new Date(agora.getTime() - ms).toISOString();

  test.each([
    [antes(10_000), 'agora'],
    [antes(5 * 60_000), '5min'],
    [antes(2 * 3_600_000), '2h'],
    [antes(3 * 86_400_000), '3d'],
  ])('%s -> %s', (iso, esperado) => {
    expect(tempoRelativo(iso, agora)).toBe(esperado);
  });

  test('data no futuro (relogio adiantado) vira "agora"', () => {
    expect(tempoRelativo('2026-09-23T15:05:00Z', agora)).toBe('agora');
  });

  test('a partir de 7 dias mostra a data, com ano se for outro', () => {
    expect(tempoRelativo('2026-03-12T12:00:00Z', agora)).toBe('12 mar');
    expect(tempoRelativo('2024-03-12T12:00:00Z', agora)).toBe('12 mar 2024');
  });
});

describe('formatarContagem', () => {
  test.each([
    [0, '0'],
    [999, '999'],
    [1000, '1 mil'],
    [3201, '3,2 mil'],
    [1999, '1,9 mil'],
    [999_999, '999,9 mil'],
    [1_250_000, '1,2 mi'],
    [2_000_000_000, '2 bi'],
  ])('%d -> %s', (valor, esperado) => {
    expect(formatarContagem(valor)).toBe(esperado);
  });
});
