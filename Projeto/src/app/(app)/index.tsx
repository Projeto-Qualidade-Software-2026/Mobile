import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  ApiErro,
  aoPostagemCriada,
  api,
  CODIGOS_CLIENTE,
  mensagemDeErro,
  type Post,
} from '@/api';
import { CardPost } from '@/components/CardPost';
import {
  alternarCurtida,
  contarComentario,
  esquecerCurtidas,
  useSincronizarPosts,
} from '@/lib/postsSincronizados';
import { useEstilos } from '@/aparencia/TemaProvider';
import type { Cores } from '@/tema';

function ehOffline(erro: unknown): boolean {
  return erro instanceof ApiErro && erro.codigo === CODIGOS_CLIENTE.semConexao;
}

export default function Feed() {
  const styles = useEstilos(criarEstilos);
  const [posts, setPosts] = useState<Post[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const [erroAoPaginar, setErroAoPaginar] = useState(false);

  // Cada recarga da primeira pagina invalida paginas que ainda estejam a caminho.
  const geracao = useRef(0);

  // Curtidas e comentarios feitos em qualquer tela (ex.: post aberto) chegam aqui.
  useSincronizarPosts(setPosts);

  // Primeira pagina, sempre sem cursor (abertura, puxar para atualizar, tentar de novo).
  const carregarInicio = useCallback(() => {
    const minha = ++geracao.current;
    const atual = () => minha === geracao.current;
    return api.posts
      .listarFeed()
      .then(
        (pagina) => {
          if (!atual()) return;
          setErro(null);
          setErroAoPaginar(false);
          esquecerCurtidas();
          setPosts(pagina.posts);
          setCursor(pagina.proximoCursor);
        },
        // Se ja ha posts na tela, eles ficam; o erro aparece numa faixa acima da lista.
        (e) => {
          if (atual()) setErro(e);
        },
      )
      .finally(() => {
        if (!atual()) return;
        setCarregando(false);
        setAtualizando(false);
        setCarregandoMais(false);
      });
  }, []);

  // Recarrega sempre que a aba volta a aparecer (sem spinner: a lista atual fica na tela).
  useFocusEffect(
    useCallback(() => {
      carregarInicio();
    }, [carregarInicio]),
  );

  // Post aprovado na composicao entra no topo sem recarregar o feed.
  useEffect(
    () =>
      aoPostagemCriada((novo) =>
        setPosts((atuais) => [novo, ...atuais.filter((p) => p.id !== novo.id)]),
      ),
    [],
  );

  // Rolagem infinita. Depois de uma falha, so pagina de novo pelo botao do rodape.
  function aoChegarNoFim() {
    if (!erroAoPaginar) carregarMais();
  }

  async function carregarMais() {
    // cursor nulo = fim da lista.
    if (!cursor || carregandoMais || atualizando) return;
    const minha = geracao.current;
    setCarregandoMais(true);
    setErroAoPaginar(false);
    try {
      const pagina = await api.posts.listarFeed(cursor);
      if (minha !== geracao.current) return;
      setErro(null);
      setPosts((atuais) => [...atuais, ...pagina.posts]);
      setCursor(pagina.proximoCursor);
    } catch (e) {
      // Falha ao paginar nao apaga o que ja esta na tela.
      if (minha !== geracao.current) return;
      setErroAoPaginar(true);
      if (ehOffline(e)) setErro(e);
    } finally {
      if (minha === geracao.current) setCarregandoMais(false);
    }
  }

  function atualizar() {
    setAtualizando(true);
    carregarInicio();
  }

  function tentarDeNovo() {
    setCarregando(true);
    carregarInicio();
  }

  if (carregando) {
    return (
      <View style={styles.centro}>
        <ActivityIndicator />
      </View>
    );
  }

  if (erro && posts.length === 0) {
    const offline = ehOffline(erro);
    return (
      <View style={styles.centro}>
        <Text style={styles.titulo}>{offline ? 'Voce esta offline' : 'Nao foi possivel carregar'}</Text>
        <Text style={[styles.secundario, styles.centralizado]}>
          {offline ? 'Conecte-se a internet para ver o feed.' : mensagemDeErro(erro)}
        </Text>
        <Pressable onPress={tentarDeNovo} accessibilityRole="button">
          <Text style={styles.link}>Tentar novamente</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.lista}>
      {erro ? (
        <View style={styles.faixa}>
          <Text style={styles.textoFaixa}>
            {ehOffline(erro) ? 'Voce esta offline' : mensagemDeErro(erro)}
          </Text>
        </View>
      ) : null}
      <FlatList
        testID="feed"
        data={posts}
        keyExtractor={(post) => String(post.id)}
        renderItem={({ item }) => (
          <CardPost post={item} onCurtir={alternarCurtida} onComentado={contarComentario} />
        )}
        refreshing={atualizando}
        onRefresh={atualizar}
        onEndReached={aoChegarNoFim}
        onEndReachedThreshold={0.5}
        contentContainerStyle={posts.length === 0 ? styles.listaVazia : undefined}
        // Primeira pagina vazia: sem amigos ou sem postagens. Diferente de "fim da lista".
        ListEmptyComponent={
          <View style={styles.centro}>
            <Text style={styles.titulo}>Seu feed esta vazio</Text>
            <Text style={[styles.secundario, styles.centralizado]}>
              Adicione amigos ou publique algo para ver postagens aqui.
            </Text>
          </View>
        }
        ListFooterComponent={
          carregandoMais ? (
            <ActivityIndicator style={styles.rodape} />
          ) : erroAoPaginar ? (
            <Pressable style={styles.rodape} onPress={carregarMais} accessibilityRole="button">
              <Text style={[styles.link, styles.centralizado]}>Tentar novamente</Text>
            </Pressable>
          ) : null
        }
      />
    </View>
  );
}

const criarEstilos = (cores: Cores) =>
  StyleSheet.create({
    lista: { flex: 1, backgroundColor: cores.fundo },
    listaVazia: { flexGrow: 1 },
    centro: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      padding: 24,
      backgroundColor: cores.fundo,
    },
    titulo: { fontSize: 17, fontWeight: '600', color: cores.texto, textAlign: 'center' },
    link: { color: cores.destaque, fontWeight: '600' },
    centralizado: { textAlign: 'center' },
    rodape: { paddingVertical: 16 },
    faixa: { backgroundColor: cores.texto, paddingVertical: 8, paddingHorizontal: 16 },
    textoFaixa: { color: cores.fundo, textAlign: 'center', fontSize: 13 },
    secundario: { color: cores.textoSecundario, fontWeight: '400' },
  });
