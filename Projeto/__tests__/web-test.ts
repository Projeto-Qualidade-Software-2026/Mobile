import { Platform } from 'react-native';

import { aplicarTemaNoNavegador } from '@/aparencia/temaNavegador';
import { criarArmazenamento } from '@/lib/armazenamento';
import { coresClaras, coresEscuras } from '@/tema';

// Partes que so rodam na web (o Jest roda como app nativo): o armazenamento no
// localStorage do navegador e o ajuste do navegador ao tema do app.

const osOriginal = Platform.OS;
const globais = globalThis as unknown as { window?: unknown; document?: unknown };

afterEach(() => {
  Platform.OS = osOriginal;
  delete globais.document;
  delete (globais.window as { localStorage?: unknown } | undefined)?.localStorage;
});

function simularLocalStorage(falhar = false) {
  const itens = new Map<string, string>();
  const quebrado = () => {
    throw new Error('armazenamento bloqueado');
  };
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: falhar
      ? { getItem: quebrado, setItem: quebrado, removeItem: quebrado }
      : {
          getItem: (chave: string) => itens.get(chave) ?? null,
          setItem: (chave: string, valor: string) => itens.set(chave, valor),
          removeItem: (chave: string) => itens.delete(chave),
        },
  });
}

describe('armazenamento na web', () => {
  test('guarda, le e apaga no localStorage', async () => {
    Platform.OS = 'web';
    simularLocalStorage();
    const armazenamento = criarArmazenamento('teste.chave');

    expect(await armazenamento.ler()).toBeNull();
    await armazenamento.gravar('valor');
    expect(await armazenamento.ler()).toBe('valor');
    await armazenamento.apagar();
    expect(await armazenamento.ler()).toBeNull();
  });

  test('localStorage bloqueado (aba anonima) nao quebra: le null e ignora gravar/apagar', async () => {
    Platform.OS = 'web';
    simularLocalStorage(true);
    const armazenamento = criarArmazenamento('teste.chave');

    await expect(armazenamento.gravar('valor')).resolves.toBeUndefined();
    await expect(armazenamento.apagar()).resolves.toBeUndefined();
    expect(await armazenamento.ler()).toBeNull();
  });
});

describe('tema no navegador', () => {
  function simularDocumento() {
    const estilos: Record<string, { id?: string; textContent?: string }> = {};
    const documento = {
      documentElement: { style: {} as Record<string, string> },
      head: { appendChild: jest.fn((el: { id: string }) => (estilos[el.id] = el)) },
      createElement: jest.fn(() => ({}) as { id?: string; textContent?: string }),
      getElementById: jest.fn((id: string) => estilos[id] ?? null),
    };
    globais.document = documento;
    return documento;
  }

  test('ajusta o color-scheme e as cores do preenchimento automatico, sem duplicar o estilo', () => {
    const documento = simularDocumento();

    aplicarTemaNoNavegador(coresEscuras, true);
    expect(documento.documentElement.style.colorScheme).toBe('dark');
    expect(documento.head.appendChild).toHaveBeenCalledTimes(1);
    const estilo = documento.head.appendChild.mock.calls[0][0] as unknown as { textContent: string };
    expect(estilo.textContent).toContain(coresEscuras.texto);

    aplicarTemaNoNavegador(coresClaras, false);
    expect(documento.documentElement.style.colorScheme).toBe('light');
    expect(documento.head.appendChild).toHaveBeenCalledTimes(1);
    expect(estilo.textContent).toContain(coresClaras.fundoComentario);
  });

  test('sem document (app nativo) nao faz nada', () => {
    expect(() => aplicarTemaNoNavegador(coresClaras, false)).not.toThrow();
  });
});
