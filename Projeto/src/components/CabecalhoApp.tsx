import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useEstilos, useTema } from '@/aparencia/TemaProvider';
import { Avatar } from '@/components/Avatar';
import { BotaoNotificacoes } from '@/components/BotaoNotificacoes';
import { BotaoTema } from '@/components/BotaoTema';
import { useSessao } from '@/sessao/SessaoProvider';
import type { Cores } from '@/tema';

// Cabecalho das abas, no layout do prototipo: logo "TP" + "TPost" a esquerda (leva ao
// inicio); tema, sino de notificacoes e o avatar (que leva ao perfil) a direita.
export function CabecalhoApp() {
  const styles = useEstilos(criarEstilos);
  const { cores } = useTema();
  const insets = useSafeAreaInsets();
  const { usuario } = useSessao();

  return (
    <View style={[styles.cabecalho, { paddingTop: insets.top + 10 }]}>
      <Pressable
        style={styles.marca}
        onPress={() => router.navigate('/')}
        hitSlop={8}
        accessibilityRole="link"
        accessibilityLabel="TPost"
        accessibilityHint="Volta para o inicio">
        <View style={styles.logo}>
          <Text style={styles.textoLogo}>TP</Text>
        </View>
        <Text style={styles.nome}>TPost</Text>
      </Pressable>

      <View style={styles.acoes}>
        {/* Busca de pessoas pelo @. */}
        <Pressable
          onPress={() => router.push('/explorar')}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel="Buscar pessoas">
          <Ionicons name="search" size={22} color={cores.texto} />
        </Pressable>
        <BotaoTema />
        <BotaoNotificacoes />
        {usuario ? (
          <Pressable
            onPress={() => router.navigate('/perfil')}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Meu perfil">
            <Avatar nome={usuario.nome} url={usuario.avatar_url ?? null} tamanho={30} />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}

const criarEstilos = (cores: Cores) =>
  StyleSheet.create({
    cabecalho: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: cores.borda,
      backgroundColor: cores.fundo,
    },
    marca: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    logo: {
      width: 28,
      height: 28,
      borderRadius: 8,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: cores.marca,
    },
    textoLogo: { color: '#FFFFFF', fontSize: 11, fontWeight: '700' },
    nome: { fontSize: 16, fontWeight: '700', color: cores.textoMarca },
    acoes: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  });
