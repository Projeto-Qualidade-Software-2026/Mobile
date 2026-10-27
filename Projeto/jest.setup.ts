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

// Sem modulo nativo de video no Jest: o player vira um objeto simples e a view, uma View.
jest.mock('expo-video', () => {
  const { createElement } = jest.requireActual('react');
  const { View } = jest.requireActual('react-native');
  return {
    useVideoPlayer: jest.fn(() => ({ play: jest.fn(), pause: jest.fn() })),
    VideoView: (props: object) => createElement(View, props),
  };
});
