import { StyleSheet, Text, View } from 'react-native';

import { cores } from '@/tema';

export function EmConstrucao({ titulo }: { titulo: string }) {
  return (
    <View style={styles.container}>
      <Text style={styles.titulo}>{titulo}</Text>
      <Text style={styles.texto}>Em construcao</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: cores.fundo },
  titulo: { fontSize: 20, fontWeight: '600', color: cores.texto },
  texto: { marginTop: 4, color: cores.textoSecundario },
});
