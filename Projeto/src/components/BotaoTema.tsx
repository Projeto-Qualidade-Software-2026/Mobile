import Ionicons from '@expo/vector-icons/Ionicons';
import { Pressable } from 'react-native';

import { useTema } from '@/aparencia/TemaProvider';

// Lua no tema claro, sol no escuro: o icone mostra para onde o toque leva.
export function BotaoTema() {
  const { cores, escuro, alternar } = useTema();

  return (
    <Pressable
      onPress={alternar}
      hitSlop={8}
      accessibilityRole="button"
      accessibilityLabel={escuro ? 'Ativar modo claro' : 'Ativar modo escuro'}>
      <Ionicons name={escuro ? 'sunny-outline' : 'moon-outline'} size={22} color={cores.texto} />
    </Pressable>
  );
}
