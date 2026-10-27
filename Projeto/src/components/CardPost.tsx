import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { mensagemDeErro, type Post } from '@/api';
import { Avatar } from '@/components/Avatar';
import { Comentarios } from '@/components/Comentarios';
import { MidiaPostTelaCheia } from '@/components/MidiaPostTelaCheia';
import { SeloCurso } from '@/components/SeloCurso';
import { CapaVideo } from '@/components/Video';
import { formatarContagem, tempoRelativo } from '@/lib/formatacao';
import { confirmar } from '@/lib/confirmar';
import { apagarPost, lembrarPost } from '@/lib/postsSincronizados';
import { useSessao } from '@/sessao/SessaoProvider';
import { useEstilos, useTema } from '@/aparencia/TemaProvider';
import type { Cores } from '@/tema';

interface Props {
  post: Post;
  onCurtir: (post: Post) => void;
  onComentado: (postId: number) => void;
  // Tocar no autor abre o perfil dele; desligado quando ja se esta nesse perfil.
  abrirAutor?: boolean;
}

// Card do feed conforme o mockup, limitado aos campos do contrato de GET /feed.
// O balao de comentarios abre a conversa logo abaixo do post.
export function CardPost({ post, onCurtir, onComentado, abrirAutor = true }: Props) {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  const [comentariosAbertos, setComentariosAbertos] = useState(false);
  const [fotoAberta, setFotoAberta] = useState(false);
  const [apagando, setApagando] = useState(false);
  const [erroAoApagar, setErroAoApagar] = useState<string | null>(null);
  const { usuario } = useSessao();
  const meu = usuario?.id === post.autor.id;
  const curtidas = formatarContagem(post.curtidas);
  const comentarios = formatarContagem(post.comentarios);

  // So o autor apaga; o post sai do feed, do perfil e de onde mais estiver aberto.
  async function apagar() {
    const sim = await confirmar(
      'Apagar publicacao?',
      'Ela sai do seu perfil e do feed dos seus amigos, com as curtidas e os comentarios.',
      'Apagar',
    );
    if (!sim) return;
    setApagando(true);
    setErroAoApagar(null);
    try {
      await apagarPost(post.id);
    } catch (e) {
      setErroAoApagar(mensagemDeErro(e));
      setApagando(false);
    }
  }

  const abrirPerfilDoAutor = () => router.push(`/usuario/${post.autor.usuario}`);
  const abrirPost = () => {
    lembrarPost(post);
    router.push(`/post/${post.id}`);
  };

  return (
    <View style={styles.card}>
      {/* Area do post, como no X: tocar em qualquer parte livre (texto, espacos, linha de
          curtir/comentar) abre o post; os botoes de dentro mantem a propria acao. Fica fora
          a conversa aberta abaixo, para tocar no campo de comentario nao trocar de tela.
          accessible={false}: o leitor de tela continua vendo cada botao separado. */}
      <Pressable
        style={styles.areaPost}
        onPress={abrirPost}
        accessible={false}
        testID={`post-${post.id}`}>
        {/* Autor a esquerda e, como no prototipo, o selo do curso a direita. */}
        <View style={styles.linhaCabecalho}>
          <Pressable
            style={styles.cabecalho}
            onPress={abrirPerfilDoAutor}
            disabled={!abrirAutor}
            accessibilityRole={abrirAutor ? 'link' : undefined}
            accessibilityLabel={abrirAutor ? `Ver perfil de ${post.autor.nome}` : undefined}>
            <Avatar nome={post.autor.nome} url={post.autor.avatar_url} />
            <Text style={styles.linhaAutor} numberOfLines={1}>
              <Text style={styles.nome}>{post.autor.nome}</Text>
              <Text style={styles.secundario}>
                {'  '}@{post.autor.usuario}
                {'  '}
                {tempoRelativo(post.criado_em)}
              </Text>
            </Text>
          </Pressable>
          {post.autor.curso ? <SeloCurso curso={post.autor.curso} /> : null}
          {meu ? (
            <Pressable
              onPress={apagar}
              disabled={apagando}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel="Apagar publicacao">
              <Ionicons name="trash-outline" size={18} color={cores.textoSecundario} />
            </Pressable>
          ) : null}
        </View>
        {erroAoApagar ? <Text style={styles.erro}>{erroAoApagar}</Text> : null}

        {/* O texto tambem e um link proprio, para o leitor de tela conseguir abrir o post. */}
        <Pressable onPress={abrirPost} accessibilityRole="link" accessibilityHint="Abre o post">
          <Text style={styles.conteudo}>{post.conteudo}</Text>
        </Pressable>

        {post.midia ? (
          <Pressable
            onPress={() => setFotoAberta(true)}
            accessibilityRole="imagebutton"
            accessibilityLabel={
              post.midia.tipo === 'video' ? 'Abrir video em tela cheia' : 'Abrir foto em tela cheia'
            }>
            {post.midia.tipo === 'video' ? (
              <CapaVideo style={styles.imagem} />
            ) : (
              <Image
                source={{ uri: post.midia.url }}
                style={styles.imagem}
                accessibilityIgnoresInvertColors
              />
            )}
          </Pressable>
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
              color={comentariosAbertos ? cores.destaque : cores.textoSecundario}
            />
            <Text style={[styles.contagem, comentariosAbertos && styles.contagemAtiva]}>
              {comentarios}
            </Text>
          </Pressable>
        </View>
      </Pressable>

      {comentariosAbertos ? (
        <Comentarios postId={post.id} onComentado={() => onComentado(post.id)} />
      ) : null}

      {fotoAberta ? (
        <MidiaPostTelaCheia
          post={post}
          visivel={fotoAberta}
          onFechar={() => setFotoAberta(false)}
          onCurtir={onCurtir}
          onComentarios={() => {
            setFotoAberta(false);
            setComentariosAbertos(true);
          }}
          onAbrirAutor={
            abrirAutor
              ? () => {
                  setFotoAberta(false);
                  abrirPerfilDoAutor();
                }
              : null
          }
        />
      ) : null}
    </View>
  );
}

const criarEstilos = (cores: Cores) =>
  StyleSheet.create({
    card: {
      paddingHorizontal: 16,
      paddingVertical: 14,
      gap: 10,
      borderBottomWidth: 1,
      borderBottomColor: cores.borda,
      backgroundColor: cores.fundo,
    },
    areaPost: { gap: 10 },
    linhaCabecalho: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    cabecalho: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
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
    contagemAtiva: { color: cores.destaque },
    erro: { fontSize: 13, color: cores.erro },
  });
