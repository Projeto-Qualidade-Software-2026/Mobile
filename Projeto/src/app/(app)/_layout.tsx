import Ionicons from '@expo/vector-icons/Ionicons';
import { router, Tabs } from 'expo-router';
import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, View, type ColorValue } from 'react-native';

import { cores } from '@/tema';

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
  return (
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: cores.primaria,
        tabBarInactiveTintColor: cores.textoSecundario,
        tabBarLabelStyle: styles.rotulo,
        tabBarStyle: styles.barra,
      }}>
      <Tabs.Screen
        name="index"
        options={aba('Inicio', 'home', 'home-outline')}
      />
      <Tabs.Screen
        name="mensagens"
        options={aba('Mensagens', 'chatbubble', 'chatbubble-outline')}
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
      {/* Fora da barra no mockup: notificacoes vira o sino do topo; explorar nao aparece. */}
      <Tabs.Screen name="notificacoes" options={{ href: null }} />
      <Tabs.Screen name="explorar" options={{ href: null }} />
    </Tabs>
  );
}

// Menor que a altura da barra: no mockup sobra espaco em cima e embaixo do "+".
const TAMANHO_PUBLICAR = 38;

const styles = StyleSheet.create({
  barra: { borderTopColor: cores.borda, backgroundColor: cores.fundo },
  rotulo: { fontSize: 11, fontWeight: '500' },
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
