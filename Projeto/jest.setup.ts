// SecureStore em memoria: nos testes nao ha keychain/keystore.
jest.mock('expo-secure-store', () => {
  const itens = new Map<string, string>();
  return {
    getItemAsync: jest.fn(async (chave: string) => itens.get(chave) ?? null),
    setItemAsync: jest.fn(async (chave: string, valor: string) => {
      itens.set(chave, valor);
    }),
    deleteItemAsync: jest.fn(async (chave: string) => {
      itens.delete(chave);
    }),
  };
});
