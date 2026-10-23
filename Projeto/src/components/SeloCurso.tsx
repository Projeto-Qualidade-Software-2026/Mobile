import { StyleSheet, Text, View } from 'react-native';

import { useEstilos } from '@/aparencia/TemaProvider';
import type { Cores } from '@/tema';

// Selo arredondado com o curso ("Direito", "Docente"), como no prototipo.
export function SeloCurso({ curso }: { curso: string }) {
  const styles = useEstilos(criarEstilos);

  return (
    <View style={styles.selo} accessible accessibilityLabel={`Curso: ${curso}`}>
      <Text style={styles.texto} numberOfLines={1}>
        {curso}
      </Text>
    </View>
  );
}

const criarEstilos = (cores: Cores) =>
  StyleSheet.create({
    selo: {
      alignSelf: 'flex-start',
      borderRadius: 999,
      paddingHorizontal: 8,
      paddingVertical: 2,
      backgroundColor: cores.fundoSelo,
    },
    texto: { fontSize: 11, fontWeight: '500', color: cores.textoSelo },
  });
