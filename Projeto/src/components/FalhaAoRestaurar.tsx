import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { useEstilos, useTema } from '@/aparencia/TemaProvider';
import type { Cores } from '@/tema';

interface Props {
  mensagem: string;
  tentando: boolean;
  onTentar: () => void;
  onSair: () => void;
}

// Abertura do app com sessao salva, mas sem conseguir falar com o servidor.
export function FalhaAoRestaurar({ mensagem, tentando, onTentar, onSair }: Props) {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  return (
    <View style={styles.container}>
      <Text style={styles.titulo}>Nao foi possivel conectar</Text>
      <Text style={styles.texto}>{mensagem}</Text>
      <Pressable
        style={[styles.botao, tentando && styles.desabilitado]}
        onPress={onTentar}
        disabled={tentando}
        accessibilityRole="button"
        accessibilityLabel="Tentar novamente">
        {tentando ? (
          <ActivityIndicator color={cores.sobrePrimaria} />
        ) : (
          <Text style={styles.textoBotao}>Tentar novamente</Text>
        )}
      </Pressable>
      <Pressable onPress={onSair} disabled={tentando} accessibilityRole="button">
        <Text style={styles.link}>Entrar com outra conta</Text>
      </Pressable>
    </View>
  );
}

const criarEstilos = (cores: Cores) =>
  StyleSheet.create({
    container: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      padding: 24,
      backgroundColor: cores.fundo,
    },
    titulo: { fontSize: 18, fontWeight: '700', color: cores.texto, textAlign: 'center' },
    texto: { color: cores.textoSecundario, textAlign: 'center' },
    botao: {
      alignSelf: 'stretch',
      marginTop: 8,
      backgroundColor: cores.primaria,
      borderRadius: 10,
      paddingVertical: 14,
      alignItems: 'center',
    },
    desabilitado: { opacity: 0.6 },
    textoBotao: { color: cores.sobrePrimaria, fontSize: 16, fontWeight: '600' },
    link: { color: cores.destaque, fontWeight: '600', paddingVertical: 8 },
  });
