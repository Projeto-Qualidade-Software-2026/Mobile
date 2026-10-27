import { DarkTheme, DefaultTheme, SplashScreen, Stack, ThemeProvider } from 'expo-router';
import { DMSans_500Medium } from '@expo-google-fonts/dm-sans/500Medium';
import { DMSans_600SemiBold } from '@expo-google-fonts/dm-sans/600SemiBold';
import { DMSans_700Bold } from '@expo-google-fonts/dm-sans/700Bold';
import { Inter_400Regular } from '@expo-google-fonts/inter/400Regular';
import { Inter_500Medium } from '@expo-google-fonts/inter/500Medium';
import { Inter_600SemiBold } from '@expo-google-fonts/inter/600SemiBold';
import { Inter_700Bold } from '@expo-google-fonts/inter/700Bold';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useMemo, type PropsWithChildren } from 'react';

import { TemaProvider, useTema } from '@/aparencia/TemaProvider';
import { FalhaAoRestaurar } from '@/components/FalhaAoRestaurar';
import { SessaoProvider, useSessao } from '@/sessao/SessaoProvider';
import { fontes } from '@/tema';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  // Fontes do prototipo. A splash fica ate carregarem; se falharem, segue com a do sistema.
  const [fontesProntas, erroFontes] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
  });
  if (!fontesProntas && !erroFontes) return null;

  return (
    <TemaProvider>
      <SessaoProvider>
        <TemaDaNavegacao>
          <Navegacao />
        </TemaDaNavegacao>
      </SessaoProvider>
    </TemaProvider>
  );
}

// Cabecalhos, barra de abas e fundo das telas seguem o tema do app (nao so o do sistema).
function TemaDaNavegacao({ children }: PropsWithChildren) {
  const { cores, escuro } = useTema();
  const tema = useMemo(() => {
    const base = escuro ? DarkTheme : DefaultTheme;
    return {
      ...base,
      fonts: {
        regular: { fontFamily: fontes.texto[400], fontWeight: '400' as const },
        medium: { fontFamily: fontes.texto[500], fontWeight: '500' as const },
        bold: { fontFamily: fontes.titulo[700], fontWeight: '700' as const },
        heavy: { fontFamily: fontes.titulo[700], fontWeight: '700' as const },
      },
      colors: {
        ...base.colors,
        primary: cores.destaque,
        background: cores.fundo,
        card: cores.fundo,
        text: cores.texto,
        border: cores.borda,
      },
    };
  }, [cores, escuro]);

  return (
    <ThemeProvider value={tema}>
      {children}
      <StatusBar style={escuro ? 'light' : 'dark'} />
    </ThemeProvider>
  );
}

function Navegacao() {
  const { usuario, carregando, falhaAoRestaurar, tentarRestaurar, sair } = useSessao();

  // Havia sessao salva mas nao deu para confirmar (rede, servidor): nao e motivo para
  // pedir login de novo. A tela fica ate o usuario tentar outra vez ou sair.
  if (falhaAoRestaurar) {
    SplashScreen.hide();
    return (
      <FalhaAoRestaurar
        mensagem={falhaAoRestaurar}
        tentando={carregando}
        onTentar={tentarRestaurar}
        onSair={sair}
      />
    );
  }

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
        <Stack.Screen
          name="editar-perfil"
          options={{ presentation: 'transparentModal', animation: 'fade' }}
        />
        <Stack.Screen name="post/[id]" />
        <Stack.Screen name="conversa/[id]" />
        <Stack.Screen name="notificacoes" />
        <Stack.Screen
          name="usuario/[usuario]"
          options={{ headerShown: true, headerBackTitle: 'Voltar' }}
        />
      </Stack.Protected>
      <Stack.Protected guard={!usuario}>
        <Stack.Screen name="login" />
      </Stack.Protected>
    </Stack>
  );
}
