import { Alert, Platform } from 'react-native';

import { confirmar } from '@/lib/confirmar';

afterEach(() => {
  jest.restoreAllMocks();
});

describe('no celular (alerta nativo)', () => {
  // Aperta o botao de indice `i` do Alert (0 = Cancelar, 1 = acao).
  function apertar(i: number) {
    return jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, botoes) => botoes?.[i].onPress?.());
  }

  test('confirmar devolve true', async () => {
    const alerta = apertar(1);
    await expect(confirmar('Apagar?', 'Sem volta.', 'Apagar')).resolves.toBe(true);
    expect(alerta).toHaveBeenCalledWith('Apagar?', 'Sem volta.', expect.arrayContaining([expect.objectContaining({ text: 'Apagar' })]), expect.anything());
  });

  test('cancelar devolve false', async () => {
    apertar(0);
    await expect(confirmar('Apagar?', 'Sem volta.', 'Apagar')).resolves.toBe(false);
  });

  test('fechar o alerta sem escolher devolve false', async () => {
    jest.spyOn(Alert, 'alert').mockImplementation((_t, _m, _b, opcoes) => opcoes?.onDismiss?.());
    await expect(confirmar('Apagar?', 'Sem volta.', 'Apagar')).resolves.toBe(false);
  });
});

describe('na web (confirm do navegador)', () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, 'OS', 'web');
  });

  test('devolve a resposta do confirm com titulo e texto', async () => {
    const confirmarJanela = jest.fn(() => true);
    Object.defineProperty(globalThis, 'window', { value: { confirm: confirmarJanela }, configurable: true });
    try {
      await expect(confirmar('Apagar?', 'Sem volta.', 'Apagar')).resolves.toBe(true);
      expect(confirmarJanela).toHaveBeenCalledWith('Apagar?\n\nSem volta.');

      confirmarJanela.mockReturnValue(false);
      await expect(confirmar('Apagar?', 'Sem volta.', 'Apagar')).resolves.toBe(false);
    } finally {
      Reflect.deleteProperty(globalThis, 'window');
    }
  });

  test('sem window (ambiente sem navegador) nao confirma', async () => {
    const original = Object.getOwnPropertyDescriptor(globalThis, 'window');
    Reflect.deleteProperty(globalThis, 'window');
    try {
      await expect(confirmar('Apagar?', 'Sem volta.', 'Apagar')).resolves.toBe(false);
    } finally {
      if (original) Object.defineProperty(globalThis, 'window', original);
    }
  });
});
