import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  ApiErro,
  aoPerfilAtualizado,
  aoPostagemCriada,
  api,
  CODIGOS_CLIENTE,
  CODIGOS_USUARIO,
  mensagemDeErro,
  type PerfilUsuario,
  type Post,
} from '@/api';
import { useEstilos, useTema } from '@/aparencia/TemaProvider';
import { Avatar } from '@/components/Avatar';
import { BotaoAmizade } from '@/components/BotaoAmizade';
import { CardPost } from '@/components/CardPost';
import { SeloCurso } from '@/components/SeloCurso';
import { formatarContagem } from '@/lib/formatacao';
import {
  alternarCurtida,
  contarComentario,
  esquecerCurtidas,
  useSincronizarPosts,
} from '@/lib/postsSincronizados';
import type { Cores } from '@/tema';

function descreverFalha(erro: unknown): { titulo: string; texto: string } {
  if (erro instanceof ApiErro && erro.codigo === CODIGOS_USUARIO.naoEncontrado) {
    return { titulo: 'Usuario nao encontrado', texto: 'Confira o @ e tente de novo.' };
  }
  if (erro instanceof ApiErro && erro.codigo === CODIGOS_CLIENTE.semConexao) {
    return { titulo: 'Voce esta offline', texto: 'Conecte-se a internet para ver o perfil.' };
  }
  return { titulo: 'Nao foi possivel carregar', texto: mensagemDeErro(erro) };
}

interface Props {
  // O @ do dono do perfil (sem a arroba).
  usuario: string;
  // Conteudo extra abaixo do botao de amizade (ex.: "Sair" no proprio perfil).
  extraCabecalho?: ReactNode;
}

// Perfil de um usuario pelo @: cabecalho com o botao decidido por amizade e as
// postagens dele paginadas. Usado pela rota /usuario/<@> e pela aba Perfil.
export function TelaPerfil({ usuario: handle, extraCabecalho }: Props) {
  const styles = useEstilos(criarEstilos);
  const { cores } = useTema();

  const [perfil, setPerfil] = useState<PerfilUsuario | null>(null);
  const [posts, setPosts] = useState<Post[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const [erroAoPaginar, setErroAoPaginar] = useState(false);
  // Perfil de quem nao e amigo: as publicacoes nao aparecem (regra do back).
  const [restrito, setRestrito] = useState(false);

  // Cada recarga invalida paginas que ainda estejam a caminho.
  const geracao = useRef(0);
  // Curtidas e comentarios feitos em qualquer tela (ex.: post aberto) chegam aqui.
  useSincronizarPosts(setPosts);

  // Perfil e primeira pagina juntos: a tela so faz sentido com os dois.
  const carregarInicio = useCallback(() => {
    const minha = ++geracao.current;
    const atual = () => minha === geracao.current;
    return Promise.all([api.usuarios.buscarPerfil(handle), api.usuarios.listarPostagens(handle)])
      .then(
        ([dadosPerfil, pagina]) => {
          if (!atual()) return;
          setErro(null);
          setErroAoPaginar(false);
          esquecerCurtidas();
          setPerfil(dadosPerfil);
          setPosts(pagina.posts);
          setCursor(pagina.proximoCursor);
          setRestrito(pagina.restrito === true);
        },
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
  }, [handle]);

  // Recarrega sempre que o perfil volta a aparecer (posts novos, amizade aceita...).
  useFocusEffect(
    useCallback(() => {
      carregarInicio();
    }, [carregarInicio]),
  );

  // "Editar perfil" salvo: cabecalho e autor dos posts ja carregados mudam na hora.
  useEffect(
    () =>
      aoPerfilAtualizado((novo) => {
        if (novo.usuario !== handle) return;
        setPerfil(novo);
        setPosts((atuais) =>
          atuais.map((p) =>
            p.autor.usuario === handle
              ? {
                  ...p,
                  autor: {
                    ...p.autor,
                    nome: novo.nome,
                    avatar_url: novo.avatar_url,
                    curso: novo.curso,
                  },
                }
              : p,
          ),
        );
      }),
    [handle],
  );

  // Post novo do dono do perfil entra no topo e soma no total, sem recarregar.
  useEffect(
    () =>
      aoPostagemCriada((novo) => {
        if (novo.autor.usuario !== handle) return;
        setPosts((atuais) => [novo, ...atuais.filter((p) => p.id !== novo.id)]);
        setPerfil((atual) =>
          atual ? { ...atual, total_postagens: atual.total_postagens + 1 } : atual,
        );
      }),
    [handle],
  );

  async function carregarMais() {
    // cursor nulo = fim da lista.
    if (!cursor || carregandoMais || atualizando) return;
    const minha = geracao.current;
    setCarregandoMais(true);
    setErroAoPaginar(false);
    try {
      const pagina = await api.usuarios.listarPostagens(handle, cursor);
      if (minha !== geracao.current) return;
      setPosts((atuais) => [...atuais, ...pagina.posts]);
      setCursor(pagina.proximoCursor);
    } catch {
      // Falha ao paginar nao apaga o que ja esta na tela.
      if (minha === geracao.current) setErroAoPaginar(true);
    } finally {
      if (minha === geracao.current) setCarregandoMais(false);
    }
  }

  if (carregando) {
    return (
      <View style={styles.centro}>
        <ActivityIndicator />
      </View>
    );
  }

  if (!perfil) {
    const falha = descreverFalha(erro);
    const naoEncontrado = erro instanceof ApiErro && erro.codigo === CODIGOS_USUARIO.naoEncontrado;
    return (
      <View style={styles.centro}>
        <Text style={styles.tituloFalha}>{falha.titulo}</Text>
        <Text style={[styles.secundario, styles.centralizado]}>{falha.texto}</Text>
        {naoEncontrado ? null : (
          <Pressable
            onPress={() => {
              setCarregando(true);
              carregarInicio();
            }}
            accessibilityRole="button">
            <Text style={styles.link}>Tentar novamente</Text>
          </Pressable>
        )}
      </View>
    );
  }

  return (
    <View style={styles.tela}>
      {erro ? (
        <View style={styles.faixa}>
          <Text style={styles.textoFaixa}>{descreverFalha(erro).titulo}</Text>
        </View>
      ) : null}
      <FlatList
        testID="postagens-do-usuario"
        data={posts}
        keyExtractor={(post) => String(post.id)}
        renderItem={({ item }) => (
          <CardPost
            post={item}
            onCurtir={alternarCurtida}
            onComentado={contarComentario}
            abrirAutor={false}
          />
        )}
        refreshing={atualizando}
        onRefresh={() => {
          setAtualizando(true);
          carregarInicio();
        }}
        onEndReached={() => {
          if (!erroAoPaginar) carregarMais();
        }}
        onEndReachedThreshold={0.5}
        ListHeaderComponent={<CabecalhoPerfil perfil={perfil} extra={extraCabecalho} onMudou={carregarInicio} />}
        ListEmptyComponent={
          restrito ? (
            <View style={styles.restrito}>
              <Ionicons name="lock-closed-outline" size={28} color={cores.textoSecundario} />
              <Text style={styles.tituloFalha}>Publicacoes so para amigos</Text>
              <Text style={[styles.secundario, styles.centralizado]}>
                Quando voces forem amigos, as publicacoes de {perfil.nome} aparecem aqui.
              </Text>
            </View>
          ) : (
            <Text style={[styles.secundario, styles.vazio]}>Nenhuma publicacao ainda.</Text>
          )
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

// Foto da faculdade sobre o degrade azul, como na capa do prototipo. A foto original do
// prototipo (photo-1523050854058) saiu do Unsplash; esta e a mesma usada no web e no back.
const FOTO_CAPA =
  'https://images.unsplash.com/photo-1541339907198-e08756dedf3f?w=800&fit=crop&auto=format';

function CabecalhoPerfil({ perfil, extra, onMudou }: { perfil: PerfilUsuario; extra?: ReactNode; onMudou: () => void }) {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);

  return (
    <View>
      <LinearGradient
        colors={[cores.marca, cores.primaria, cores.marca]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.capa}>
        <Image source={{ uri: FOTO_CAPA }} style={styles.fotoCapa} />
      </LinearGradient>

      <View style={styles.cabecalho}>
        <View style={styles.linhaAvatar}>
          <View style={styles.bordaAvatar}>
            <Avatar nome={perfil.nome} url={perfil.avatar_url} tamanho={80} />
          </View>
          {perfil.amizade === 'eu_mesmo' ? (
            <Pressable
              style={styles.botaoEditar}
              onPress={() => router.push('/editar-perfil')}
              accessibilityRole="button"
              accessibilityLabel="Editar perfil">
              <Ionicons name="create-outline" size={15} color={cores.destaque} />
              <Text style={styles.textoEditar}>Editar perfil</Text>
            </Pressable>
          ) : (
            <BotaoAmizade
              amizade={perfil.amizade}
              amizadeId={perfil.amizade_id}
              usuarioId={perfil.id}
              nome={perfil.nome}
              onMudou={onMudou}
            />
          )}
        </View>

        <Text style={styles.nome}>{perfil.nome}</Text>
        <Text style={styles.usuario}>@{perfil.usuario}</Text>
        {perfil.curso || perfil.ano ? (
          <View style={styles.linhaCurso}>
            {perfil.curso ? <SeloCurso curso={perfil.curso} /> : null}
            {perfil.ano ? <Text style={styles.ano}>{perfil.ano}</Text> : null}
          </View>
        ) : null}
        {perfil.bio ? <Text style={styles.bio}>{perfil.bio}</Text> : null}
        {/* O back tem amizades, nao seguidores: o numero e o de amigos aceitos. */}
        <View style={styles.linhaNumeros}>
          <Text style={styles.secundario}>
            <Text style={styles.numero}>{formatarContagem(perfil.amigos)}</Text>{' '}
            {perfil.amigos === 1 ? 'amigo' : 'amigos'}
          </Text>
          <Text style={styles.secundario}>
            <Text style={styles.numero}>{formatarContagem(perfil.total_postagens)}</Text>{' '}
            {perfil.total_postagens === 1 ? 'publicacao' : 'publicacoes'}
          </Text>
        </View>
        {extra}
      </View>

      <View style={styles.secao}>
        <Text style={styles.tituloSecao}>Publicacoes ({formatarContagem(perfil.total_postagens)})</Text>
      </View>
    </View>
  );
}

const criarEstilos = (cores: Cores) =>
  StyleSheet.create({
    tela: { flex: 1, backgroundColor: cores.fundo },
    centro: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      padding: 24,
      backgroundColor: cores.fundo,
    },
    tituloFalha: { fontSize: 17, fontWeight: '600', color: cores.texto, textAlign: 'center' },
    secundario: { color: cores.textoSecundario },
    centralizado: { textAlign: 'center' },
    link: { color: cores.destaque, fontWeight: '600' },
    faixa: { backgroundColor: cores.texto, paddingVertical: 8, paddingHorizontal: 16 },
    textoFaixa: { color: cores.fundo, textAlign: 'center', fontSize: 13 },
    capa: { height: 112, overflow: 'hidden' },
    fotoCapa: { ...StyleSheet.absoluteFill, opacity: 0.2 },
    cabecalho: {
      paddingHorizontal: 16,
      paddingBottom: 16,
      borderBottomWidth: 1,
      borderBottomColor: cores.borda,
    },
    linhaAvatar: {
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-between',
      marginTop: -40,
      marginBottom: 12,
    },
    bordaAvatar: { borderRadius: 44, borderWidth: 4, borderColor: cores.fundo },
    botaoEditar: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 999,
      borderWidth: 1,
      borderColor: cores.destaque,
    },
    textoEditar: { fontSize: 13, fontWeight: '600', color: cores.destaque },
    nome: { fontSize: 18, fontWeight: '700', color: cores.textoMarca },
    usuario: { marginBottom: 6, fontSize: 13, color: cores.textoSecundario },
    linhaCurso: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    ano: { fontSize: 11, color: cores.textoSecundario },
    bio: { marginTop: 8, fontSize: 14, lineHeight: 20, color: cores.texto },
    linhaNumeros: { flexDirection: 'row', gap: 20, marginTop: 12 },
    numero: { fontWeight: '700', color: cores.texto },
    secao: {
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: cores.borda,
    },
    tituloSecao: { fontSize: 14, fontWeight: '700', color: cores.textoMarca },
    vazio: { textAlign: 'center', padding: 24 },
    restrito: { alignItems: 'center', gap: 8, padding: 32 },
    rodape: { paddingVertical: 16 },
  });
