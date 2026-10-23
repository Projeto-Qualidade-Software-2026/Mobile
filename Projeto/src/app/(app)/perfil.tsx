import { Pressable, StyleSheet, Text } from 'react-native';

import { useEstilos } from '@/aparencia/TemaProvider';
import { TelaPerfil } from '@/components/TelaPerfil';
import { useSessao } from '@/sessao/SessaoProvider';
import type { Cores } from '@/tema';

// A aba Perfil e o proprio perfil (o mesmo de tocar na propria foto), com "Sair".
export default function Perfil() {
  const styles = useEstilos(criarEstilos);
  const { usuario, sair } = useSessao();
  if (!usuario) return null;

  return (
    <TelaPerfil
      usuario={usuario.usuario}
      extraCabecalho={
        <Pressable style={styles.botao} onPress={sair} accessibilityRole="button">
          <Text style={styles.textoBotao}>Sair</Text>
        </Pressable>
      }
    />
  );
}

const criarEstilos = (cores: Cores) =>
  StyleSheet.create({
    botao: {
      alignSelf: 'stretch',
      marginTop: 16,
      borderWidth: 1,
      borderColor: cores.borda,
      borderRadius: 10,
      paddingVertical: 10,
      alignItems: 'center',
    },
    textoBotao: { color: cores.erro, fontWeight: '600' },
  });
