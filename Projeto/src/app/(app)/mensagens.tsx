import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';

import { ApiErro, api, CODIGOS_CLIENTE, mensagemDeErro, type Conversa, type UsuarioAmizade } from '@/api';
import { useEstilos, useTema } from '@/aparencia/TemaProvider';
import { Avatar } from '@/components/Avatar';
import { tempoRelativo } from '@/lib/formatacao';
import { definirNaoLidas } from '@/lib/mensagensNaoLidas';
import { useSessao } from '@/sessao/SessaoProvider';
import type { Cores } from '@/tema';

function ehOffline(erro: unknown): boolean {
  return erro instanceof ApiErro && erro.codigo === CODIGOS_CLIENTE.semConexao;
}

// Linhas da lista: as conversas e, depois, os amigos que ainda nao tem conversa.
type Linha =
  | { tipo: 'conversa'; conversa: Conversa }
  | { tipo: 'titulo'; texto: string }
  | { tipo: 'amigo'; amigo: UsuarioAmizade };

// Lista de conversas, como no mockup: a com mensagem mais recente primeiro. Abaixo, os amigos
// sem conversa: tocar num deles abre a conversa vazia, pronta para o primeiro "oi".
export default function Mensagens() {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  const { usuario } = useSessao();
  const [conversas, setConversas] = useState<Conversa[]>([]);
  const [amigos, setAmigos] = useState<UsuarioAmizade[]>([]);
  const [abrindo, setAbrindo] = useState<number | null>(null);
  const [erroAoAbrir, setErroAoAbrir] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const geracao = useRef(0);

  const carregar = useCallback(() => {
    const minha = ++geracao.current;
    const atual = () => minha === geracao.current;
    // Falhar ao listar os amigos nao esconde as conversas: so a lista de amigos fica vazia.
    const doUsuario = api.amizades.listar().then(
      (aceitas) =>
        aceitas.flatMap((a) => {
          const amigo = usuario && api.amizades.amigoDe(a, usuario);
          return amigo ? [amigo] : [];
        }),
      (): UsuarioAmizade[] => [],
    );
    return Promise.all([api.conversas.listar(), doUsuario])
      .then(
        ([lista, pessoas]) => {
          if (!atual()) return;
          setErro(null);
          setConversas(lista);
          setAmigos(pessoas);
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
  }, [usuario]);

  // Recarrega ao voltar para a aba (ex.: depois de ler ou responder uma conversa).
  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  const semConversa = amigos
    .filter((amigo) => !conversas.some((c) => c.participante.id === amigo.id))
    .sort((a, b) => a.name.localeCompare(b.name));
  const linhas: Linha[] = [
    ...conversas.map((conversa): Linha => ({ tipo: 'conversa', conversa })),
    ...(semConversa.length > 0
      ? [
          { tipo: 'titulo', texto: conversas.length > 0 ? 'Iniciar uma conversa' : 'Converse com seus amigos' } as Linha,
          ...semConversa.map((amigo): Linha => ({ tipo: 'amigo', amigo })),
        ]
      : []),
  ];

  // Comeca (ou retoma) a conversa com o amigo e abre a tela dela.
  async function conversarCom(amigo: UsuarioAmizade) {
    if (abrindo !== null) return;
    setAbrindo(amigo.id);
    setErroAoAbrir(null);
    try {
      const conversa = await api.conversas.abrirCom(amigo.id);
      router.push(`/conversa/${conversa.id}`);
    } catch (e) {
      setErroAoAbrir(mensagemDeErro(e));
    } finally {
      setAbrindo(null);
    }
  }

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
      {erroAoAbrir ? (
        <View style={styles.faixa}>
          <Text style={styles.textoFaixa}>{erroAoAbrir}</Text>
        </View>
      ) : null}
      <FlatList
        testID="conversas"
        data={linhas}
        keyExtractor={(l) => (l.tipo === 'conversa' ? `c${l.conversa.id}` : l.tipo === 'amigo' ? `a${l.amigo.id}` : 'titulo')}
        renderItem={({ item }) =>
          item.tipo === 'conversa' ? (
            <ItemConversa conversa={item.conversa} />
          ) : item.tipo === 'titulo' ? (
            <Text style={styles.secao} accessibilityRole="header">
              {item.texto}
            </Text>
          ) : (
            <ItemAmigo amigo={item.amigo} ocupado={abrindo !== null} onPress={() => conversarCom(item.amigo)} />
          )
        }
        refreshing={atualizando}
        onRefresh={() => {
          setAtualizando(true);
          carregar();
        }}
        contentContainerStyle={linhas.length === 0 ? styles.listaVazia : undefined}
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

function ItemAmigo({ amigo, ocupado, onPress }: { amigo: UsuarioAmizade; ocupado: boolean; onPress: () => void }) {
  const styles = useEstilos(criarEstilos);

  return (
    <Pressable
      style={[styles.item, ocupado && styles.itemOcupado]}
      onPress={onPress}
      disabled={ocupado}
      accessibilityRole="button"
      accessibilityLabel={`Enviar mensagem para ${amigo.name}`}>
      <Avatar nome={amigo.name} url={amigo.avatar_url ?? null} tamanho={44} />
      <View style={styles.textos}>
        <Text style={styles.nome} numberOfLines={1}>
          {amigo.name}
        </Text>
        <Text style={styles.resumo} numberOfLines={1}>
          @{amigo.identificador_publico}
          {amigo.curso ? ` · ${amigo.curso}` : ''}
        </Text>
      </View>
    </Pressable>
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
    itemOcupado: { opacity: 0.5 },
    secao: {
      paddingHorizontal: 16,
      paddingVertical: 12,
      fontSize: 14,
      fontWeight: '700',
      color: cores.textoMarca,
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
