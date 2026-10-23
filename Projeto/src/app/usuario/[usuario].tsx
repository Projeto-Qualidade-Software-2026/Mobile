import { Stack, useLocalSearchParams } from 'expo-router';

import { TelaPerfil } from '@/components/TelaPerfil';

// Perfil de qualquer usuario, aberto pelo @ (rota /usuario/<@>).
export default function PerfilDeUsuario() {
  const { usuario } = useLocalSearchParams<{ usuario: string }>();

  return (
    <>
      <Stack.Screen options={{ title: `@${usuario}` }} />
      <TelaPerfil usuario={usuario} />
    </>
  );
}
