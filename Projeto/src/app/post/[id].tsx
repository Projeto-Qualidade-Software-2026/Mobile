import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ApiErro, api, mensagemDeErro, type Post } from '@/api';
import { useEstilos, useTema } from '@/aparencia/TemaProvider';
import { Avatar } from '@/components/Avatar';
import { Comentarios } from '@/components/Comentarios';
import { MidiaPostTelaCheia } from '@/components/MidiaPostTelaCheia';
import { SeloCurso } from '@/components/SeloCurso';
import { CapaVideo } from '@/components/Video';
import { dataCompleta, formatarContagem } from '@/lib/formatacao';
import { confirmar } from '@/lib/confirmar';
import {
  alternarCurtida,
  aoAlterarPost,
  apagarPost,
  contarComentario,
  lembrarPost,
  postLembrado,
} from '@/lib/postsSincronizados';
import { useSessao } from '@/sessao/SessaoProvider';
import type { Cores } from '@/tema';

function voltar() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

// Post aberto, como no X: o post em destaque e a conversa logo abaixo.
export default function PostAberto() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const postId = Number(id);
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  const insets = useSafeAreaInsets();
  const campoComentario = useRef<TextInput>(null);

  // Vindo de uma lista, o post ja esta na memoria; senao (notificacao, pagina
  // atualizada na web) busca no servidor.
  const [post, setPost] = useState<Post | null>(() => postLembrado(postId));
  const [buscando, setBuscando] = useState(() => !postLembrado(postId));
  const [erro, setErro] = useState<unknown>(null);
  const [fotoAberta, setFotoAberta] = useState(false);
  const [erroAoApagar, setErroAoApagar] = useState<string | null>(null);
  const { usuario } = useSessao();

  const buscar = useCallback(() => {
    let ativo = true;
    api.posts.buscar(postId).then(
      (encontrado) => {
        if (!ativo) return;
        lembrarPost(encontrado);
        setErro(null);
        setPost(encontrado);
        setBuscando(false);
      },
      (e) => {
        if (!ativo) return;
        setErro(e);
        setBuscando(false);
      },
    );
    return () => {
      ativo = false;
    };
  }, [postId]);

  // Busca ao abrir e de novo ao voltar para o post (curtidas e comentarios novos).
  useFocusEffect(buscar);

  // Curtida ou comentario feitos aqui (ou em outra tela) mantem este post em dia.
  useEffect(
    () =>
      aoAlterarPost((alterado, atualizar) => {
        if (alterado === postId) setPost((atual) => (atual ? atualizar(atual) : atual));
      }),
    [postId],
  );

  const meu = !!post && usuario?.id === post.autor.id;

  // So o autor apaga; o post sai de todas as listas e a tela volta.
  async function apagar() {
    if (!post) return;
    const sim = await confirmar(
      'Apagar publicacao?',
      'Ela sai do seu perfil e do feed dos seus amigos, com as curtidas e os comentarios.',
      'Apagar',
    );
    if (!sim) return;
    try {
      await apagarPost(post.id);
      voltar();
    } catch (e) {
      setErroAoApagar(mensagemDeErro(e));
    }
  }

  const cabecalho = (
    <View style={[styles.cabecalho, { paddingTop: insets.top + 8 }]}>
      <Pressable onPress={voltar} hitSlop={12} accessibilityRole="button" accessibilityLabel="Voltar">
        <Ionicons name="arrow-back" size={24} color={cores.texto} />
      </Pressable>
      <Text style={[styles.titulo, styles.tituloFlex]}>Post</Text>
      {meu ? (
        <Pressable onPress={apagar} hitSlop={12} accessibilityRole="button" accessibilityLabel="Apagar publicacao">
          <Ionicons name="trash-outline" size={22} color={cores.textoSecundario} />
        </Pressable>
      ) : null}
    </View>
  );

  if (!post && buscando) {
    return (
      <View style={styles.tela}>
        {cabecalho}
        <View style={styles.centro}>
          <ActivityIndicator />
        </View>
      </View>
    );
  }

  if (!post) {
    const naoEncontrado = erro instanceof ApiErro && erro.status === 404;
    // Post de quem nao e amigo: o back responde 403 (mesma regra do feed).
    const soAmigos = erro instanceof ApiErro && erro.status === 403;
    return (
      <View style={styles.tela}>
        {cabecalho}
        <View style={styles.centro}>
          <Text style={styles.tituloFalha}>
            {soAmigos ? 'Publicacao so para amigos' : naoEncontrado ? 'Post nao encontrado' : 'Nao foi possivel carregar'}
          </Text>
          <Text style={[styles.secundario, styles.centralizado]}>
            {soAmigos
              ? 'Apenas o autor e os amigos dele podem ver esta publicacao.'
              : naoEncontrado
                ? 'Ele pode ter sido apagado.'
                : mensagemDeErro(erro)}
          </Text>
          {naoEncontrado || soAmigos ? (
            <Pressable onPress={() => router.replace('/')} accessibilityRole="button">
              <Text style={styles.link}>Voltar ao feed</Text>
            </Pressable>
          ) : (
            <Pressable
              onPress={() => {
                setBuscando(true);
                buscar();
              }}
              accessibilityRole="button">
              <Text style={styles.link}>Tentar novamente</Text>
            </Pressable>
          )}
        </View>
      </View>
    );
  }

  const curtidas = formatarContagem(post.curtidas);
  const comentarios = formatarContagem(post.comentarios);
  const abrirAutor = () => router.push(`/usuario/${post.autor.usuario}`);

  return (
    <KeyboardAvoidingView
      style={styles.tela}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {cabecalho}
      <ScrollView
        contentContainerStyle={[styles.conteudoRolagem, { paddingBottom: insets.bottom + 16 }]}
        keyboardShouldPersistTaps="handled">
        {/* Autor a esquerda e o selo do curso a direita, como no card. */}
        <View style={styles.linhaAutor}>
          <Pressable
            style={styles.autor}
            onPress={abrirAutor}
            accessibilityRole="link"
            accessibilityLabel={`Ver perfil de ${post.autor.nome}`}>
            <Avatar nome={post.autor.nome} url={post.autor.avatar_url} tamanho={44} />
            <View style={styles.textosAutor}>
              <Text style={styles.nome} numberOfLines={1}>
                {post.autor.nome}
              </Text>
              <Text style={styles.secundario} numberOfLines={1}>
                @{post.autor.usuario}
              </Text>
            </View>
          </Pressable>
          {post.autor.curso ? <SeloCurso curso={post.autor.curso} /> : null}
        </View>

        {erroAoApagar ? <Text style={styles.erro}>{erroAoApagar}</Text> : null}

        <Text style={styles.texto} selectable>
          {post.conteudo}
        </Text>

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
              <Image source={{ uri: post.midia.url }} style={styles.imagem} />
            )}
          </Pressable>
        ) : null}

        <Text style={styles.secundario}>{dataCompleta(post.criado_em)}</Text>

        <View style={styles.acoes}>
          <Pressable
            style={styles.acao}
            onPress={() => {
              alternarCurtida(post);
            }}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`${curtidas} curtidas`}
            accessibilityHint={post.curtido_por_mim ? 'Toque para descurtir' : 'Toque para curtir'}
            accessibilityState={{ selected: post.curtido_por_mim }}>
            <Ionicons
              name={post.curtido_por_mim ? 'heart' : 'heart-outline'}
              size={22}
              color={post.curtido_por_mim ? cores.curtida : cores.textoSecundario}
            />
            <Text style={[styles.contagem, post.curtido_por_mim && { color: cores.curtida }]}>
              {curtidas}
            </Text>
          </Pressable>
          <Pressable
            style={styles.acao}
            onPress={() => campoComentario.current?.focus()}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={`${comentarios} comentarios`}
            accessibilityHint="Escrever um comentario">
            <Ionicons name="chatbubble-outline" size={21} color={cores.textoSecundario} />
            <Text style={styles.contagem}>{comentarios}</Text>
          </Pressable>
        </View>

        <Comentarios
          postId={post.id}
          onComentado={() => contarComentario(post.id)}
          porPagina={20}
          campoRef={campoComentario}
        />
      </ScrollView>

      {fotoAberta ? (
        <MidiaPostTelaCheia
          post={post}
          visivel={fotoAberta}
          onFechar={() => setFotoAberta(false)}
          onCurtir={alternarCurtida}
          onComentarios={() => {
            setFotoAberta(false);
            campoComentario.current?.focus();
          }}
          onAbrirAutor={() => {
            setFotoAberta(false);
            abrirAutor();
          }}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

const criarEstilos = (cores: Cores) =>
  StyleSheet.create({
    tela: { flex: 1, backgroundColor: cores.fundo },
    cabecalho: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 20,
      paddingHorizontal: 16,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: cores.borda,
    },
    titulo: { fontSize: 18, fontWeight: '700', color: cores.texto },
    tituloFlex: { flex: 1 },
    erro: { fontSize: 14, color: cores.erro },
    conteudoRolagem: { padding: 16, gap: 14 },
    linhaAutor: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    autor: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
    textosAutor: { flex: 1 },
    nome: { fontSize: 16, fontWeight: '700', color: cores.texto },
    secundario: { fontSize: 14, color: cores.textoSecundario },
    texto: { fontSize: 18, lineHeight: 26, color: cores.texto },
    imagem: {
      width: '100%',
      aspectRatio: 16 / 10,
      borderRadius: 14,
      backgroundColor: cores.borda,
    },
    acoes: {
      flexDirection: 'row',
      gap: 28,
      paddingVertical: 10,
      borderTopWidth: 1,
      borderColor: cores.borda,
    },
    acao: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    contagem: { fontSize: 15, color: cores.textoSecundario },
    centro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
    tituloFalha: { fontSize: 17, fontWeight: '600', color: cores.texto },
    centralizado: { textAlign: 'center' },
    link: { color: cores.destaque, fontWeight: '600' },
  });
