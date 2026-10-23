import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Post } from '@/api';
import { aplicarFontes } from '@/aparencia/tipografia';
import { useTema } from '@/aparencia/TemaProvider';
import { Avatar } from '@/components/Avatar';
import { PlayerVideo } from '@/components/Video';
import { formatarContagem, tempoRelativo } from '@/lib/formatacao';

// A midia aparece sempre sobre fundo preto, no tema claro ou escuro (como no X).
const TEXTO = '#FFFFFF';
const TEXTO_SECUNDARIO = 'rgba(255, 255, 255, 0.7)';

interface Props {
  post: Post;
  visivel: boolean;
  onFechar: () => void;
  onCurtir: (post: Post) => void;
  onComentarios: () => void;
  // null quando o autor nao deve virar link (ja se esta no perfil dele).
  onAbrirAutor: (() => void) | null;
}

// Foto ou video do post em tela cheia: autor em cima, curtir e comentar embaixo.
export function MidiaPostTelaCheia({
  post,
  visivel,
  onFechar,
  onCurtir,
  onComentarios,
  onAbrirAutor,
}: Props) {
  const { cores } = useTema();
  const insets = useSafeAreaInsets();
  const { midia } = post;
  if (!midia) return null;
  const video = midia.tipo === 'video';

  const curtidas = formatarContagem(post.curtidas);
  const comentarios = formatarContagem(post.comentarios);

  return (
    <Modal
      visible={visivel}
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
            accessibilityLabel={video ? 'Fechar video' : 'Fechar foto'}>
            <Ionicons name="close" size={28} color={TEXTO} />
          </Pressable>
          <Pressable
            style={styles.autor}
            onPress={onAbrirAutor ?? undefined}
            disabled={!onAbrirAutor}
            accessibilityRole={onAbrirAutor ? 'link' : undefined}
            accessibilityLabel={onAbrirAutor ? `Ver perfil de ${post.autor.nome}` : undefined}>
            <Avatar nome={post.autor.nome} url={post.autor.avatar_url} tamanho={36} />
            <View style={styles.textosAutor}>
              <Text style={styles.nome} numberOfLines={1}>
                {post.autor.nome}
              </Text>
              <Text style={styles.secundario} numberOfLines={1}>
                @{post.autor.usuario} · {tempoRelativo(post.criado_em)}
              </Text>
            </View>
          </Pressable>
        </View>

        {video ? (
          <PlayerVideo url={midia.url} style={styles.foto} />
        ) : (
          <Image
            source={{ uri: midia.url }}
            style={styles.foto}
            resizeMode="contain"
            accessibilityLabel={`Foto de ${post.autor.nome}`}
          />
        )}

        <View style={styles.acoes}>
          <Pressable
            style={styles.acao}
            onPress={() => onCurtir(post)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`${curtidas} curtidas`}
            accessibilityHint={post.curtido_por_mim ? 'Toque para descurtir' : 'Toque para curtir'}
            accessibilityState={{ selected: post.curtido_por_mim }}>
            <Ionicons
              name={post.curtido_por_mim ? 'heart' : 'heart-outline'}
              size={24}
              color={post.curtido_por_mim ? cores.curtida : TEXTO}
            />
            <Text style={[styles.contagem, post.curtido_por_mim && { color: cores.curtida }]}>
              {curtidas}
            </Text>
          </Pressable>
          <Pressable
            style={styles.acao}
            onPress={onComentarios}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`${comentarios} comentarios`}
            accessibilityHint="Fecha a tela cheia e abre os comentarios">
            <Ionicons name="chatbubble-outline" size={22} color={TEXTO} />
            <Text style={styles.contagem}>{comentarios}</Text>
          </Pressable>
        </View>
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
  autor: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
  textosAutor: { flex: 1 },
  nome: { color: TEXTO, fontSize: 15, fontWeight: '700' },
  secundario: { color: TEXTO_SECUNDARIO, fontSize: 13 },
  foto: { flex: 1, width: '100%' },
  acoes: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: 32,
    paddingVertical: 14,
  },
  acao: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  contagem: { color: TEXTO, fontSize: 15 },
}),
);
