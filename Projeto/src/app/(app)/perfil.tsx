import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatarContagem } from '@/lib/formatacao';
import { useSessao } from '@/sessao/SessaoProvider';
import { cores } from '@/tema';

export default function Perfil() {
  const { usuario, sair } = useSessao();
  if (!usuario) return null;

  return (
    <View style={styles.container}>
      <Text style={styles.nome}>{usuario.nome}</Text>
      <Text style={styles.secundario}>@{usuario.usuario}</Text>
      <Text style={styles.secundario}>
        {formatarContagem(usuario.seguidores)} seguidores · {formatarContagem(usuario.seguindo)}{' '}
        seguindo
      </Text>
      <Pressable style={styles.botao} onPress={sair} accessibilityRole="button">
        <Text style={styles.textoBotao}>Sair</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 24, gap: 6, backgroundColor: cores.fundo },
  nome: { fontSize: 22, fontWeight: '700', color: cores.texto },
  secundario: { color: cores.textoSecundario },
  botao: {
    marginTop: 24,
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  textoBotao: { color: cores.erro, fontWeight: '600' },
});
