import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useEstilos, useTema } from '@/aparencia/TemaProvider';
import {
  atualizarNotificacoesNaoLidas,
  useNotificacoesNaoLidas,
} from '@/lib/notificacoesNaoLidas';
import type { Cores } from '@/tema';

// Sino do topo, como no prototipo: contador vermelho de nao lidas e abre as notificacoes.
export function BotaoNotificacoes() {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  const naoLidas = useNotificacoesNaoLidas();

  useEffect(() => {
    atualizarNotificacoesNaoLidas();
  }, []);

  return (
    <Pressable
      onPress={() => router.push('/notificacoes')}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={
        naoLidas > 0
          ? `Notificacoes, ${naoLidas} ${naoLidas === 1 ? 'nao lida' : 'nao lidas'}`
          : 'Notificacoes'
      }>
      <Ionicons name="notifications-outline" size={22} color={cores.texto} />
      {naoLidas > 0 ? (
        <View style={styles.contador}>
          <Text style={styles.textoContador}>{naoLidas > 99 ? '99+' : naoLidas}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const TAMANHO = 16;

const criarEstilos = (cores: Cores) =>
  StyleSheet.create({
    contador: {
      position: 'absolute',
      top: -5,
      right: -6,
      minWidth: TAMANHO,
      height: TAMANHO,
      paddingHorizontal: 3,
      borderRadius: TAMANHO / 2,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: cores.contador,
    },
    textoContador: { color: '#FFFFFF', fontSize: 9, fontWeight: '700' },
  });
