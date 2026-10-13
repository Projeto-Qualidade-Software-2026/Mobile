import { SplashScreen, Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';

import { SessaoProvider, useSessao } from '@/sessao/SessaoProvider';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <SessaoProvider>
      <Navegacao />
      <StatusBar style="auto" />
    </SessaoProvider>
  );
}

function Navegacao() {
  const { usuario, carregando } = useSessao();

  // Mantem a splash ate saber se ha sessao salva, evitando piscar a tela de login.
  if (carregando) return null;
  SplashScreen.hide();

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!!usuario}>
        <Stack.Screen name="(app)" />
        <Stack.Screen
          name="nova-postagem"
          options={{ presentation: 'transparentModal', animation: 'fade' }}
        />
      </Stack.Protected>
      <Stack.Protected guard={!usuario}>
        <Stack.Screen name="login" />
      </Stack.Protected>
    </Stack>
  );
}
