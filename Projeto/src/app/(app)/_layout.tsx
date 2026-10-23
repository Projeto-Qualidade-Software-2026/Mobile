import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Tabs } from 'expo-router';
import { useEffect, type ComponentProps } from 'react';
import { Pressable, StyleSheet, View, type ColorValue } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useEstilos, useTema } from '@/aparencia/TemaProvider';
import { CabecalhoApp } from '@/components/CabecalhoApp';
import { atualizarNaoLidas, useNaoLidas } from '@/lib/mensagensNaoLidas';
import type { Cores } from '@/tema';

type NomeIcone = ComponentProps<typeof Ionicons>['name'];

// Icone cheio na aba ativa e contornado nas demais, como no mockup. O rotulo de
// acessibilidade explicito evita o "2 of 7" que contaria as rotas escondidas.
function aba(titulo: string, ativo: NomeIcone, inativo: NomeIcone) {
  function IconeAba({ color, focused }: { color: ColorValue; focused: boolean }) {
    return <Ionicons name={focused ? ativo : inativo} size={24} color={color} />;
  }
  return { title: titulo, tabBarAccessibilityLabel: titulo, tabBarIcon: IconeAba };
}

// Barra inferior do mockup: Inicio, Mensagens, "+", Noticias, Perfil.
export default function AppLayout() {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  const insets = useSafeAreaInsets();
  const naoLidas = useNaoLidas();

  // O contador da aba Mensagens vale desde a entrada no app, antes de abrir a aba.
  useEffect(() => {
    atualizarNaoLidas();
  }, []);

  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: cores.destaque,
        tabBarInactiveTintColor: cores.textoSecundario,
        tabBarLabelStyle: styles.rotulo,
        // A altura padrao (49) nao cabe icone + rotulo: na web o rotulo saia cortado.
        // Ao fixar a altura, a area segura de baixo (iPhone) precisa ser somada aqui.
        tabBarStyle: [styles.barra, { height: ALTURA_BARRA + insets.bottom }],
        // Mesmo cabecalho em todas as abas, como no mockup.
        header: () => <CabecalhoApp />,
      }}>
      <Tabs.Screen
        name="index"
        options={aba('Inicio', 'home', 'home-outline')}
      />
      <Tabs.Screen
        name="mensagens"
        options={{
          ...aba('Mensagens', 'chatbubble', 'chatbubble-outline'),
          // Bolinha vermelha com o total de nao lidas, como no mockup.
          tabBarBadge: naoLidas > 0 ? naoLidas : undefined,
          tabBarBadgeStyle: styles.contador,
          tabBarAccessibilityLabel:
            naoLidas > 0 ? `Mensagens, ${naoLidas} nao lidas` : 'Mensagens',
        }}
      />
      {/* O "+" nao e uma aba: abre a folha de nova publicacao por cima da tela atual. */}
      <Tabs.Screen
        name="publicar"
        options={{
          title: 'Publicar',
          tabBarButton: () => (
            <View style={styles.vagaPublicar}>
              <Pressable
                style={styles.botaoPublicar}
                onPress={() => router.push('/nova-postagem')}
                accessibilityRole="button"
                accessibilityLabel="Nova postagem">
                <Ionicons name="add" size={24} color={cores.sobrePrimaria} />
              </Pressable>
            </View>
          ),
        }}
      />
      <Tabs.Screen
        name="noticias"
        options={aba('Noticias', 'newspaper', 'newspaper-outline')}
      />
      <Tabs.Screen
        name="perfil"
        options={aba('Perfil', 'person', 'person-outline')}
      />
      {/* Fora da barra no mockup: explorar nao aparece. */}
      <Tabs.Screen name="explorar" options={{ href: null }} />
    </Tabs>
  );
}

// Respiro do item (5 + 5) + icone (28) + rotulo (14) = 52, com folga.
const ALTURA_BARRA = 58;

// Menor que a altura da barra: no mockup sobra espaco em cima e embaixo do "+".
const TAMANHO_PUBLICAR = 38;

const criarEstilos = (cores: Cores) =>
  StyleSheet.create({
    barra: { borderTopColor: cores.borda, backgroundColor: cores.fundo },
    // lineHeight fixo: sem ele o navegador usa uma altura de linha maior que a do celular.
    rotulo: { fontSize: 11, lineHeight: 14, fontWeight: '500' },
    contador: { backgroundColor: cores.contador, fontSize: 10, fontWeight: '700' },
    vagaPublicar: { flex: 1, alignItems: 'center', justifyContent: 'center' },
    botaoPublicar: {
      width: TAMANHO_PUBLICAR,
      height: TAMANHO_PUBLICAR,
      borderRadius: TAMANHO_PUBLICAR / 2,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: cores.primaria,
      elevation: 3,
      shadowColor: '#000',
      shadowOpacity: 0.15,
      shadowRadius: 4,
      shadowOffset: { width: 0, height: 2 },
    },
  });
