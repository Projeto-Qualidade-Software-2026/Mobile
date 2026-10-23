import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { ApiErro, api, CODIGOS_CLIENTE, mensagemDeErro, type Conversa } from '@/api';
import { useEstilos, useTema } from '@/aparencia/TemaProvider';
import { Avatar } from '@/components/Avatar';
import { tempoRelativo } from '@/lib/formatacao';
import { definirNaoLidas } from '@/lib/mensagensNaoLidas';
import type { Cores } from '@/tema';

function ehOffline(erro: unknown): boolean {
  return erro instanceof ApiErro && erro.codigo === CODIGOS_CLIENTE.semConexao;
}

// Lista de conversas, como no mockup: a com mensagem mais recente primeiro.
export default function Mensagens() {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  const [conversas, setConversas] = useState<Conversa[]>([]);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const geracao = useRef(0);

  const carregar = useCallback(() => {
    const minha = ++geracao.current;
    const atual = () => minha === geracao.current;
    return api.conversas
      .listar()
      .then(
        (lista) => {
          if (!atual()) return;
          setErro(null);
          setConversas(lista);
          // A lista ja diz quantas nao lidas ha: o contador da aba acompanha.
          definirNaoLidas(lista.reduce((total, c) => total + c.nao_lidas, 0));
        },
        (e) => {
          if (atual()) setErro(e);
        },
      )
      .finally(() => {
        if (!atual()) return;
        setCarregando(false);
        setAtualizando(false);
      });
  }, []);

  // Recarrega ao voltar para a aba (ex.: depois de ler ou responder uma conversa).
  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  // O topo do app e o mesmo em todas as abas; o titulo da lista fica aqui, como no prototipo.
  const topo = (
    <View style={styles.topo}>
      <Text style={styles.tituloPagina} accessibilityRole="header">
        Mensagens
      </Text>
    </View>
  );

  if (carregando) {
    return (
      <View style={styles.tela}>
        {topo}
        <View style={styles.centro}>
          <ActivityIndicator />
        </View>
      </View>
    );
  }

  if (erro && conversas.length === 0) {
    const offline = ehOffline(erro);
    return (
      <View style={styles.tela}>
        {topo}
        <View style={styles.centro}>
          <Text style={styles.titulo}>
            {offline ? 'Voce esta offline' : 'Nao foi possivel carregar'}
          </Text>
          <Text style={[styles.secundario, styles.centralizado]}>
            {offline ? 'Conecte-se a internet para ver suas mensagens.' : mensagemDeErro(erro)}
          </Text>
          <Pressable
            onPress={() => {
              setCarregando(true);
              carregar();
            }}
            accessibilityRole="button">
            <Text style={styles.link}>Tentar novamente</Text>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.tela}>
      {topo}
      {erro ? (
        <View style={styles.faixa}>
          <Text style={styles.textoFaixa}>
            {ehOffline(erro) ? 'Voce esta offline' : mensagemDeErro(erro)}
          </Text>
        </View>
      ) : null}
      <FlatList
        testID="conversas"
        data={conversas}
        keyExtractor={(c) => String(c.id)}
        renderItem={({ item }) => <ItemConversa conversa={item} />}
        refreshing={atualizando}
        onRefresh={() => {
          setAtualizando(true);
          carregar();
        }}
        contentContainerStyle={conversas.length === 0 ? styles.listaVazia : undefined}
        ListEmptyComponent={
          <View style={styles.centro}>
            <View style={styles.iconeVazio}>
              <Ionicons name="chatbubble-outline" size={28} color={cores.destaque} />
            </View>
            <Text style={styles.titulo}>Suas mensagens</Text>
            <Text style={[styles.secundario, styles.centralizado]}>
              Voce ainda nao tem conversas.
            </Text>
          </View>
        }
      />
    </View>
  );
}

function ItemConversa({ conversa }: { conversa: Conversa }) {
  const styles = useEstilos(criarEstilos);
  const { participante, ultima_mensagem: ultima, nao_lidas: naoLidas } = conversa;
  const anexo = ultima?.midia?.tipo === 'video' ? 'Video' : 'Foto';
  const resumo = ultima ? ultima.conteudo || anexo : 'Nenhuma mensagem ainda';

  return (
    <Pressable
      style={styles.item}
      onPress={() => router.push(`/conversa/${conversa.id}`)}
      accessibilityRole="button"
      accessibilityLabel={`Conversa com ${participante.nome}${naoLidas > 0 ? `, ${naoLidas} nao lidas` : ''}`}>
      <View>
        <Avatar nome={participante.nome} url={participante.avatar_url} tamanho={44} />
        {naoLidas > 0 ? (
          <View style={styles.bolinha}>
            <Text style={styles.textoBolinha}>{naoLidas}</Text>
          </View>
        ) : null}
      </View>
      <View style={styles.textos}>
        <View style={styles.linha}>
          <Text style={styles.nome} numberOfLines={1}>
            {participante.nome}
          </Text>
          {ultima ? <Text style={styles.tempo}>{tempoRelativo(ultima.criado_em)}</Text> : null}
        </View>
        <Text style={[styles.resumo, naoLidas > 0 && styles.resumoNaoLido]} numberOfLines={1}>
          {resumo}
        </Text>
      </View>
    </Pressable>
  );
}

const TAMANHO_BOLINHA = 18;

const criarEstilos = (cores: Cores) =>
  StyleSheet.create({
    tela: { flex: 1, backgroundColor: cores.fundo },
    topo: {
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: cores.borda,
    },
    tituloPagina: { fontSize: 17, fontWeight: '700', color: cores.texto },
    listaVazia: { flexGrow: 1 },
    centro: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      padding: 24,
      backgroundColor: cores.fundo,
    },
    iconeVazio: {
      width: 64,
      height: 64,
      borderRadius: 32,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: cores.fundoComentario,
    },
    titulo: { fontSize: 17, fontWeight: '600', color: cores.texto, textAlign: 'center' },
    secundario: { color: cores.textoSecundario },
    centralizado: { textAlign: 'center' },
    link: { color: cores.destaque, fontWeight: '600' },
    faixa: { backgroundColor: cores.texto, paddingVertical: 8, paddingHorizontal: 16 },
    textoFaixa: { color: cores.fundo, textAlign: 'center', fontSize: 13 },
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: cores.borda,
    },
    bolinha: {
      position: 'absolute',
      top: -2,
      right: -2,
      minWidth: TAMANHO_BOLINHA,
      height: TAMANHO_BOLINHA,
      paddingHorizontal: 4,
      borderRadius: TAMANHO_BOLINHA / 2,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: cores.primaria,
    },
    textoBolinha: { color: cores.sobrePrimaria, fontSize: 10, fontWeight: '700' },
    textos: { flex: 1, gap: 2 },
    linha: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    nome: { flex: 1, fontSize: 15, fontWeight: '600', color: cores.texto },
    tempo: { fontSize: 12, color: cores.textoSecundario },
    resumo: { fontSize: 14, color: cores.textoSecundario },
    resumoNaoLido: { color: cores.destaque, fontWeight: '500' },
  });
