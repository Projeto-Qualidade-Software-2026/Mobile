import { Tabs } from 'expo-router';

import { cores } from '@/tema';

// Abas provisorias; icones e ordem finais vem do mockup.
export default function AppLayout() {
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: cores.primaria }}>
      <Tabs.Screen name="index" options={{ title: 'Inicio' }} />
      <Tabs.Screen name="explorar" options={{ title: 'Explorar' }} />
      <Tabs.Screen name="notificacoes" options={{ title: 'Notificacoes' }} />
      <Tabs.Screen name="perfil" options={{ title: 'Perfil' }} />
    </Tabs>
  );
}
