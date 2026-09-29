import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { api, mensagemDeErro, type Post } from '@/api';
import { formatarContagem, tempoRelativo } from '@/lib/formatacao';
import { cores } from '@/tema';

export default function Feed() {
  const [posts, setPosts] = useState<Post[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const carregarInicio = useCallback(
    () =>
      api.posts
        .listarFeed()
        .then(
          (pagina) => {
            setErro(null);
            setPosts(pagina.posts);
            setCursor(pagina.proximoCursor);
          },
          (e) => setErro(mensagemDeErro(e)),
        )
        .finally(() => {
          setCarregando(false);
          setAtualizando(false);
        }),
    [],
  );

  useEffect(() => {
    carregarInicio();
  }, [carregarInicio]);

  async function carregarMais() {
    if (!cursor || carregandoMais) return;
    setCarregandoMais(true);
    try {
      const pagina = await api.posts.listarFeed(cursor);
      setPosts((atuais) => [...atuais, ...pagina.posts]);
      setCursor(pagina.proximoCursor);
    } catch {
      // Falha ao paginar nao apaga o que ja esta na tela; o proximo scroll tenta de novo.
    } finally {
      setCarregandoMais(false);
    }
  }

  if (carregando) {
    return (
      <View style={styles.centro}>
        <ActivityIndicator />
      </View>
    );
  }

  if (erro && posts.length === 0) {
    return (
      <View style={styles.centro}>
        <Text style={styles.erro}>{erro}</Text>
        <Pressable
          onPress={() => {
            setCarregando(true);
            carregarInicio();
          }}
          accessibilityRole="button">
          <Text style={styles.link}>Tentar novamente</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <FlatList
      style={styles.lista}
      data={posts}
      keyExtractor={(post) => post.id}
      renderItem={({ item }) => <ItemPost post={item} />}
      refreshing={atualizando}
      onRefresh={() => {
        setAtualizando(true);
        carregarInicio();
      }}
      onEndReached={carregarMais}
      onEndReachedThreshold={0.5}
      ListFooterComponent={carregandoMais ? <ActivityIndicator style={styles.rodape} /> : null}
    />
  );
}

// Visual provisorio: sera substituido pelo card do mockup.
function ItemPost({ post }: { post: Post }) {
  return (
    <View style={styles.post}>
      <Text style={styles.autor}>
        {post.autor.nome}{' '}
        <Text style={styles.secundario}>
          @{post.autor.usuario} · {tempoRelativo(post.criadoEm)}
        </Text>
      </Text>
      <Text style={styles.texto}>{post.texto}</Text>
      <Text style={styles.secundario}>
        {formatarContagem(post.curtidas)} curtidas · {formatarContagem(post.comentarios)} comentarios
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  lista: { backgroundColor: cores.fundo },
  centro: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
    backgroundColor: cores.fundo,
  },
  erro: { color: cores.erro, textAlign: 'center' },
  link: { color: cores.primaria, fontWeight: '600' },
  rodape: { paddingVertical: 16 },
  post: { padding: 16, gap: 6, borderBottomWidth: 1, borderBottomColor: cores.borda },
  autor: { fontWeight: '600', color: cores.texto },
  texto: { color: cores.texto, fontSize: 15 },
  secundario: { color: cores.textoSecundario, fontWeight: '400' },
});
