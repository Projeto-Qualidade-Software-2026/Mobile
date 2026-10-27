import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// Um valor de texto que sobrevive a reabrir o app (ou a atualizar a pagina, na web).
export interface Armazenamento {
  ler(): Promise<string | null>;
  gravar(valor: string): Promise<void>;
  apagar(): Promise<void>;
}

function noSecureStore(chave: string): Armazenamento {
  return {
    ler: () => SecureStore.getItemAsync(chave),
    gravar: (valor) => SecureStore.setItemAsync(chave, valor),
    apagar: () => SecureStore.deleteItemAsync(chave),
  };
}

// SecureStore nao existe na web; la usamos o localStorage do navegador.
// O acesso pode falhar (aba anonima, armazenamento bloqueado): nesse caso nada
// e guardado e o valor dura so ate atualizar a pagina.
function navegador(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

function noLocalStorage(chave: string): Armazenamento {
  return {
    ler: async () => {
      try {
        return navegador()?.getItem(chave) ?? null;
      } catch {
        return null;
      }
    },
    gravar: async (valor) => {
      try {
        navegador()?.setItem(chave, valor);
      } catch {}
    },
    apagar: async () => {
      try {
        navegador()?.removeItem(chave);
      } catch {}
    },
  };
}

export function criarArmazenamento(chave: string): Armazenamento {
  return Platform.OS === 'web' ? noLocalStorage(chave) : noSecureStore(chave);
}
