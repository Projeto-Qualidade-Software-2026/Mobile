import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import type { Post } from '@/api';
import { Avatar } from '@/components/Avatar';
import { Comentarios } from '@/components/Comentarios';
import { formatarContagem, tempoRelativo } from '@/lib/formatacao';
import { cores } from '@/tema';

interface Props {
  post: Post;
  onCurtir: (post: Post) => void;
  onComentado: (postId: number) => void;
}

// Card do feed conforme o mockup, limitado aos campos do contrato de GET /feed.
// O balao de comentarios abre a conversa logo abaixo do post.
export function CardPost({ post, onCurtir, onComentado }: Props) {
  const [comentariosAbertos, setComentariosAbertos] = useState(false);
  const curtidas = formatarContagem(post.curtidas);
  const comentarios = formatarContagem(post.comentarios);

  return (
    <View style={styles.card}>
      <View style={styles.cabecalho}>
        <Avatar nome={post.autor.nome} url={post.autor.avatar_url} />
        <Text style={styles.linhaAutor} numberOfLines={1}>
          <Text style={styles.nome}>{post.autor.nome}</Text>
          <Text style={styles.secundario}>
            {'  '}@{post.autor.usuario}
            {'  '}
            {tempoRelativo(post.criado_em)}
          </Text>
        </Text>
      </View>

      <Text style={styles.conteudo}>{post.conteudo}</Text>

      {post.imagem_url ? (
        <Image
          source={{ uri: post.imagem_url }}
          style={styles.imagem}
          accessibilityIgnoresInvertColors
        />
      ) : null}

      <View style={styles.acoes}>
        <Pressable
          style={styles.acao}
          onPress={() => {
            onCurtir(post);
          }}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`${curtidas} curtidas`}
          accessibilityHint={post.curtido_por_mim ? 'Toque para descurtir' : 'Toque para curtir'}
          accessibilityState={{ selected: post.curtido_por_mim }}>
          <Ionicons
            name={post.curtido_por_mim ? 'heart' : 'heart-outline'}
            size={20}
            color={post.curtido_por_mim ? cores.curtida : cores.textoSecundario}
          />
          <Text style={[styles.contagem, post.curtido_por_mim && styles.contagemCurtida]}>
            {curtidas}
          </Text>
        </Pressable>
        <Pressable
          style={styles.acao}
          onPress={() => setComentariosAbertos((aberto) => !aberto)}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`${comentarios} comentarios`}
          accessibilityState={{ expanded: comentariosAbertos }}>
          <Ionicons
            name={comentariosAbertos ? 'chatbubble' : 'chatbubble-outline'}
            size={19}
            color={comentariosAbertos ? cores.primaria : cores.textoSecundario}
          />
          <Text style={[styles.contagem, comentariosAbertos && styles.contagemAtiva]}>
            {comentarios}
          </Text>
        </Pressable>
      </View>

      {comentariosAbertos ? (
        <Comentarios postId={post.id} onComentado={() => onComentado(post.id)} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingHorizontal: 16,
    paddingVertical: 14,
    gap: 10,
    borderBottomWidth: 1,
    borderBottomColor: cores.borda,
    backgroundColor: cores.fundo,
  },
  cabecalho: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  linhaAutor: { flex: 1 },
  nome: { fontSize: 15, fontWeight: '700', color: cores.texto },
  secundario: { fontSize: 13, color: cores.textoSecundario },
  conteudo: { fontSize: 15, lineHeight: 22, color: cores.texto },
  imagem: {
    width: '100%',
    aspectRatio: 16 / 10,
    borderRadius: 12,
    backgroundColor: cores.borda,
  },
  acoes: { flexDirection: 'row', gap: 22 },
  acao: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  contagem: { fontSize: 14, color: cores.textoSecundario },
  contagemCurtida: { color: cores.curtida },
  contagemAtiva: { color: cores.primaria },
});
