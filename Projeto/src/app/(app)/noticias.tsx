import { useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { ApiErro, api, CODIGOS_CLIENTE, mensagemDeErro, type Noticia } from '@/api';
import { useEstilos, useTema } from '@/aparencia/TemaProvider';
import { dataCurta } from '@/lib/formatacao';
import type { Cores } from '@/tema';

function ehOffline(erro: unknown): boolean {
  return erro instanceof ApiErro && erro.codigo === CODIGOS_CLIENTE.semConexao;
}

// Cor da etiqueta por categoria, como no prototipo, em claro e escuro.
const CORES_CATEGORIA: Record<string, { claro: [string, string]; escuro: [string, string] }> = {
  Pesquisa: { claro: ['#F3E8FF', '#7E22CE'], escuro: ['rgba(88, 28, 135, 0.3)', '#D8B4FE'] },
  Eventos: { claro: ['#DBEAFE', '#1D4ED8'], escuro: ['rgba(30, 58, 138, 0.3)', '#93C5FD'] },
  Biblioteca: { claro: ['#FEF3C7', '#B45309'], escuro: ['rgba(120, 53, 15, 0.3)', '#FCD34D'] },
  Conquistas: { claro: ['#DCFCE7', '#15803D'], escuro: ['rgba(20, 83, 45, 0.3)', '#86EFAC'] },
  Estagios: { claro: ['#FFE4E6', '#BE123C'], escuro: ['rgba(136, 19, 55, 0.3)', '#FDA4AF'] },
};
// Categoria que o app ainda nao conhece: etiqueta cinza.
const CORES_PADRAO = { claro: ['#F3F4F6', '#4B5563'], escuro: ['#1F2937', '#D1D5DB'] } as const;

function Etiqueta({ categoria, pequena }: { categoria: string; pequena?: boolean }) {
  const { escuro } = useTema();
  const styles = useEstilos(criarEstilos);
  const cores = CORES_CATEGORIA[categoria] ?? CORES_PADRAO;
  const [fundo, texto] = escuro ? cores.escuro : cores.claro;

  return (
    <View style={[styles.etiqueta, { backgroundColor: fundo }]}>
      <Text style={[styles.textoEtiqueta, pequena && styles.textoEtiquetaPequena, { color: texto }]}>
        {categoria}
      </Text>
    </View>
  );
}

// "Noticias da Toledo", como no prototipo: a mais recente em destaque e as demais em lista.
export default function Noticias() {
  const styles = useEstilos(criarEstilos);
  const [noticias, setNoticias] = useState<Noticia[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const [erroAoPaginar, setErroAoPaginar] = useState(false);

  // Cada recarga invalida paginas que ainda estejam a caminho.
  const geracao = useRef(0);

  const carregarInicio = useCallback(() => {
    const minha = ++geracao.current;
    const atual = () => minha === geracao.current;
    return api.noticias
      .listar()
      .then(
        (pagina) => {
          if (!atual()) return;
          setErro(null);
          setErroAoPaginar(false);
          setNoticias(pagina.noticias);
          setCursor(pagina.proximoCursor);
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
  }, []);

  // Recarrega sempre que a aba volta a aparecer.
  useFocusEffect(
    useCallback(() => {
      carregarInicio();
    }, [carregarInicio]),
  );

  async function carregarMais() {
    // cursor nulo = fim da lista.
    if (!cursor || carregandoMais || atualizando) return;
    const minha = geracao.current;
    setCarregandoMais(true);
    setErroAoPaginar(false);
    try {
      const pagina = await api.noticias.listar(cursor);
      if (minha !== geracao.current) return;
      setNoticias((atuais) => [...atuais, ...pagina.noticias]);
      setCursor(pagina.proximoCursor);
    } catch {
      if (minha === geracao.current) setErroAoPaginar(true);
    } finally {
      if (minha === geracao.current) setCarregandoMais(false);
    }
  }

  const topo = (
    <View style={styles.topo}>
      <Text style={styles.tituloPagina}>Noticias da Toledo</Text>
      <Text style={styles.subtitulo}>Fique por dentro de tudo que acontece na universidade</Text>
    </View>
  );

  if (carregando) {
    return (
      <View style={styles.centro}>
        <ActivityIndicator />
      </View>
    );
  }

  if (erro && noticias.length === 0) {
    const offline = ehOffline(erro);
    return (
      <View style={styles.tela}>
        {topo}
        <View style={styles.centro}>
          <Text style={styles.titulo}>{offline ? 'Voce esta offline' : 'Nao foi possivel carregar'}</Text>
          <Text style={[styles.secundario, styles.centralizado]}>
            {offline ? 'Conecte-se a internet para ver as noticias.' : mensagemDeErro(erro)}
          </Text>
          <Pressable
            onPress={() => {
              setCarregando(true);
              carregarInicio();
            }}
            accessibilityRole="button">
            <Text style={styles.link}>Tentar novamente</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  const [destaque, ...demais] = noticias;

  return (
    <View style={styles.tela}>
      {erro ? (
        <View style={styles.faixa}>
          <Text style={styles.textoFaixa}>
            {ehOffline(erro) ? 'Voce esta offline' : mensagemDeErro(erro)}
          </Text>
        </View>
      ) : null}
      <FlatList
        testID="noticias"
        data={demais}
        keyExtractor={(n) => String(n.id)}
        renderItem={({ item }) => <ItemNoticia noticia={item} />}
        contentContainerStyle={styles.lista}
        refreshing={atualizando}
        onRefresh={() => {
          setAtualizando(true);
          carregarInicio();
        }}
        onEndReached={() => {
          if (!erroAoPaginar) carregarMais();
        }}
        onEndReachedThreshold={0.5}
        ListHeaderComponent={
          <>
            {topo}
            {destaque ? <Destaque noticia={destaque} /> : null}
          </>
        }
        ListEmptyComponent={
          destaque ? null : (
            <Text style={[styles.secundario, styles.vazio]}>Nenhuma noticia por enquanto.</Text>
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

function Destaque({ noticia }: { noticia: Noticia }) {
  const styles = useEstilos(criarEstilos);

  return (
    <View style={styles.destaque} accessible accessibilityLabel={`Destaque: ${noticia.titulo}`}>
      {noticia.imagem_url ? (
        <Image source={{ uri: noticia.imagem_url }} style={styles.imagemDestaque} />
      ) : null}
      <View style={styles.corpoDestaque}>
        <Etiqueta categoria={noticia.categoria} />
        <Text style={styles.tituloDestaque}>{noticia.titulo}</Text>
        <Text style={styles.resumoDestaque}>{noticia.resumo}</Text>
        <Text style={styles.data}>{dataCurta(noticia.publicado_em)}</Text>
      </View>
    </View>
  );
}

function ItemNoticia({ noticia }: { noticia: Noticia }) {
  const styles = useEstilos(criarEstilos);

  return (
    <View style={styles.item}>
      {noticia.imagem_url ? (
        <Image source={{ uri: noticia.imagem_url }} style={styles.miniatura} />
      ) : null}
      <View style={styles.textosItem}>
        <Etiqueta categoria={noticia.categoria} pequena />
        <Text style={styles.tituloItem} numberOfLines={2}>
          {noticia.titulo}
        </Text>
        <Text style={styles.resumoItem} numberOfLines={2}>
          {noticia.resumo}
        </Text>
        <Text style={styles.data}>{dataCurta(noticia.publicado_em)}</Text>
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
    titulo: { fontSize: 17, fontWeight: '600', color: cores.texto, textAlign: 'center' },
    secundario: { color: cores.textoSecundario },
    centralizado: { textAlign: 'center' },
    link: { color: cores.destaque, fontWeight: '600' },
    faixa: { backgroundColor: cores.texto, paddingVertical: 8, paddingHorizontal: 16 },
    textoFaixa: { color: cores.fundo, textAlign: 'center', fontSize: 13 },
    lista: { paddingBottom: 24 },
    topo: {
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: cores.borda,
    },
    tituloPagina: { fontSize: 17, fontWeight: '700', color: cores.texto },
    subtitulo: { marginTop: 2, fontSize: 12, color: cores.textoSecundario },
    destaque: {
      margin: 16,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: cores.borda,
      overflow: 'hidden',
      backgroundColor: cores.fundo,
    },
    imagemDestaque: { width: '100%', height: 192, backgroundColor: cores.borda },
    corpoDestaque: { padding: 16, gap: 8 },
    tituloDestaque: { fontSize: 17, fontWeight: '700', lineHeight: 23, color: cores.texto },
    resumoDestaque: { fontSize: 14, lineHeight: 21, color: cores.textoSecundario },
    item: {
      flexDirection: 'row',
      gap: 12,
      marginHorizontal: 16,
      marginBottom: 12,
      padding: 12,
      borderRadius: 12,
      borderWidth: 1,
      borderColor: cores.borda,
      backgroundColor: cores.fundo,
    },
    miniatura: { width: 80, height: 80, borderRadius: 8, backgroundColor: cores.borda },
    textosItem: { flex: 1, gap: 4 },
    tituloItem: { fontSize: 14, fontWeight: '600', lineHeight: 19, color: cores.texto },
    resumoItem: { fontSize: 13, lineHeight: 18, color: cores.textoSecundario },
    data: { fontSize: 12, color: cores.textoSecundario },
    etiqueta: { alignSelf: 'flex-start', borderRadius: 4, paddingHorizontal: 8, paddingVertical: 2 },
    textoEtiqueta: { fontSize: 12, fontWeight: '500' },
    textoEtiquetaPequena: { fontSize: 11 },
    vazio: { textAlign: 'center', padding: 24 },
    rodape: { paddingVertical: 16 },
  });
