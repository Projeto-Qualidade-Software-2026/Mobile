import { Alert, Platform } from 'react-native';

// Pergunta antes de uma acao sem volta (apagar post, desfazer amizade). No celular, o
// alerta nativo; na web o Alert do React Native nao aparece, entao usa o confirm do navegador.
export function confirmar(titulo: string, texto: string, botao: string): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(typeof window !== 'undefined' && window.confirm(`${titulo}\n\n${texto}`));
  }
  return new Promise((resolver) => {
    Alert.alert(titulo, texto, [
      { text: 'Cancelar', style: 'cancel', onPress: () => resolver(false) },
      { text: botao, style: 'destructive', onPress: () => resolver(true) },
    ], { cancelable: true, onDismiss: () => resolver(false) });
  });
}
