import { Image, StyleSheet, Text, View } from 'react-native';

import { useEstilos } from '@/aparencia/TemaProvider';
import type { Cores } from '@/tema';

interface Props {
  nome: string;
  url: string | null;
  tamanho?: number;
}

// Foto redonda; sem url, mostra as iniciais do nome.
export function Avatar({ nome, url, tamanho = 40 }: Props) {
  const styles = useEstilos(criarEstilos);
  const forma = { width: tamanho, height: tamanho, borderRadius: tamanho / 2 };

  if (url) {
    return <Image source={{ uri: url }} style={[styles.base, forma]} />;
  }
  const iniciais = nome
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0].toUpperCase())
    .join('');
  return (
    <View style={[styles.base, styles.vazio, forma]}>
      <Text style={[styles.iniciais, { fontSize: tamanho * 0.36 }]}>{iniciais}</Text>
    </View>
  );
}

const criarEstilos = (cores: Cores) =>
  StyleSheet.create({
    base: { backgroundColor: cores.borda },
    vazio: { alignItems: 'center', justifyContent: 'center' },
    iniciais: { color: cores.textoSecundario, fontWeight: '600' },
  });
