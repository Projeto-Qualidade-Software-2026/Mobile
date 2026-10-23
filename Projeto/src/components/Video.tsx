import Ionicons from '@expo/vector-icons/Ionicons';
import { useVideoPlayer, VideoView } from 'expo-video';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

// Capa de video em listas (post, balao): quadro escuro com play. Nao gera
// miniatura do primeiro quadro, para nao carregar o video so para mostrar a lista.
export function CapaVideo({ style, tamanhoPlay = 52 }: { style?: StyleProp<ViewStyle>; tamanhoPlay?: number }) {
  return (
    <View style={[styles.capa, style]}>
      <View
        style={[
          styles.play,
          { width: tamanhoPlay, height: tamanhoPlay, borderRadius: tamanhoPlay / 2 },
        ]}>
        <Ionicons name="play" size={tamanhoPlay / 2} color="#FFFFFF" />
      </View>
    </View>
  );
}

// Player em tela cheia: comeca tocando, com os controles do sistema. Em componente
// proprio para o player so existir enquanto o video esta aberto.
export function PlayerVideo({ url, style }: { url: string; style?: StyleProp<ViewStyle> }) {
  const player = useVideoPlayer(url, (p) => {
    p.play();
  });

  return (
    <VideoView
      player={player}
      style={style}
      contentFit="contain"
      nativeControls
      fullscreenOptions={{ enable: true }}
      accessibilityLabel="Video em tela cheia"
    />
  );
}

const styles = StyleSheet.create({
  capa: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#1F2937' },
  play: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
  },
});
