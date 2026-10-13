import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const CHAVE = 'auth.token';

// SecureStore nao existe na web; la o token vive so em memoria (nao persiste).
const persistente = Platform.OS !== 'web';

// undefined = ainda nao lido do armazenamento.
let cache: string | null | undefined;

export async function obterToken(): Promise<string | null> {
  if (cache === undefined) {
    cache = persistente ? await SecureStore.getItemAsync(CHAVE) : null;
  }
  return cache;
}

export async function salvarToken(token: string): Promise<void> {
  cache = token;
  if (persistente) await SecureStore.setItemAsync(CHAVE, token);
}

export async function limparToken(): Promise<void> {
  cache = null;
  if (persistente) await SecureStore.deleteItemAsync(CHAVE);
}
