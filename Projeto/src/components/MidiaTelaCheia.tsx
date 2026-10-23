import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Midia } from '@/api';
import { aplicarFontes } from '@/aparencia/tipografia';
import { PlayerVideo } from '@/components/Video';

// Sempre sobre fundo preto, no tema claro ou escuro (como a foto do post).
const TEXTO = '#FFFFFF';
const TEXTO_SECUNDARIO = 'rgba(255, 255, 255, 0.7)';

interface Props {
  midia: Midia;
  // Quem enviou e quando, mostrados no topo.
  titulo: string;
  subtitulo: string;
  onFechar: () => void;
}

// Foto ou video de uma mensagem em tela cheia. Video toca com os controles do sistema.
export function MidiaTelaCheia({ midia, titulo, subtitulo, onFechar }: Props) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible
      animationType="fade"
      onRequestClose={onFechar}
      statusBarTranslucent
      supportedOrientations={['portrait', 'landscape']}>
      <View style={[styles.tela, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
        <View style={styles.topo}>
          <Pressable
            onPress={onFechar}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={midia.tipo === 'video' ? 'Fechar video' : 'Fechar foto'}>
            <Ionicons name="close" size={28} color={TEXTO} />
          </Pressable>
          <View style={styles.textos}>
            <Text style={styles.titulo} numberOfLines={1}>
              {titulo}
            </Text>
            <Text style={styles.subtitulo} numberOfLines={1}>
              {subtitulo}
            </Text>
          </View>
        </View>

        {midia.tipo === 'video' ? (
          <PlayerVideo url={midia.url} style={styles.conteudo} />
        ) : (
          <Image
            source={{ uri: midia.url }}
            style={styles.conteudo}
            resizeMode="contain"
            accessibilityLabel="Foto em tela cheia"
          />
        )}
      </View>
    </Modal>
  );
}

const styles = aplicarFontes(
  StyleSheet.create({
  tela: { flex: 1, backgroundColor: '#000000' },
  topo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  textos: { flex: 1 },
  titulo: { color: TEXTO, fontSize: 15, fontWeight: '700' },
  subtitulo: { color: TEXTO_SECUNDARIO, fontSize: 13 },
  conteudo: { flex: 1, width: '100%' },
}),
);
