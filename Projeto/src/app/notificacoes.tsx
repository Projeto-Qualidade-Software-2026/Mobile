import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useFocusEffect } from 'expo-router';
import type { ComponentProps } from 'react';
import { useCallback, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  ApiErro,
  api,
  CODIGOS_CLIENTE,
  mensagemDeErro,
  type Notificacao,
  type TipoNotificacao,
} from '@/api';
import { useEstilos, useTema } from '@/aparencia/TemaProvider';
import { Avatar } from '@/components/Avatar';
import { tempoRelativo } from '@/lib/formatacao';
import {
  atualizarNotificacoesNaoLidas,
  definirNotificacoesNaoLidas,
} from '@/lib/notificacoesNaoLidas';
import type { Cores } from '@/tema';

function ehOffline(erro: unknown): boolean {
  return erro instanceof ApiErro && erro.codigo === CODIGOS_CLIENTE.semConexao;
}

function voltar() {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}

// Icone do tipo, no canto do avatar (o prototipo usa emoji; aqui, icones do app).
const ICONES: Record<TipoNotificacao, ComponentProps<typeof Ionicons>['name']> = {
  curtida: 'heart',
  comentario: 'chatbubble',
  seguir: 'person-add',
  mencao: 'at',
};

function corDoTipo(tipo: TipoNotificacao, cores: Cores): string {
  switch (tipo) {
    case 'curtida':
      return cores.curtida;
    case 'comentario':
      return cores.primaria;
    case 'seguir':
      return '#16A34A';
    case 'mencao':
      return '#7C3AED';
  }
}

// Notificacoes, abertas pelo sino do topo. Como no prototipo: nao lidas em destaque
// e "Marcar todas como lidas". Tocar numa notificacao leva ao post ou ao perfil.
export default function Notificacoes() {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  const insets = useSafeAreaInsets();

  const [notificacoes, setNotificacoes] = useState<Notificacao[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [atualizando, setAtualizando] = useState(false);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const [marcando, setMarcando] = useState(false);
  const geracao = useRef(0);

  const carregarInicio = useCallback(() => {
    const minha = ++geracao.current;
    const atual = () => minha === geracao.current;
    return api.notificacoes
      .listar()
      .then(
        (pagina) => {
          if (!atual()) return;
          setErro(null);
          setNotificacoes(pagina.notificacoes);
          setCursor(pagina.proximoCursor);
          // O sino acompanha o que o servidor diz agora.
          atualizarNotificacoesNaoLidas();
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

  // Recarrega sempre que a tela aparece (ex.: ao voltar de um post ou perfil).
  useFocusEffect(
    useCallback(() => {
      carregarInicio();
    }, [carregarInicio]),
  );

  async function carregarMais() {
    if (!cursor || carregandoMais || atualizando) return;
    const minha = geracao.current;
    setCarregandoMais(true);
    try {
      const pagina = await api.notificacoes.listar(cursor);
      if (minha !== geracao.current) return;
      setNotificacoes((atuais) => [...atuais, ...pagina.notificacoes]);
      setCursor(pagina.proximoCursor);
    } catch {
      // Rolar de novo tenta outra vez.
    } finally {
      if (minha === geracao.current) setCarregandoMais(false);
    }
  }

  async function marcarTodas() {
    if (marcando) return;
    setMarcando(true);
    try {
      await api.notificacoes.marcarTodasLidas();
      setErro(null);
      setNotificacoes((atuais) => atuais.map((n) => ({ ...n, lida: true })));
      definirNotificacoesNaoLidas(0);
    } catch (e) {
      // As notificacoes continuam como estavam; a faixa explica o motivo.
      setErro(e);
    } finally {
      setMarcando(false);
    }
  }

  // Curtida, comentario e mencao abrem o post; "seguir" abre o perfil de quem seguiu.
  function abrir(notificacao: Notificacao) {
    if (!notificacao.lida) {
      setNotificacoes((atuais) =>
        atuais.map((n) => (n.id === notificacao.id ? { ...n, lida: true } : n)),
      );
      api.notificacoes
        .marcarLida(notificacao.id)
        .then(atualizarNotificacoesNaoLidas)
        .catch(() => {});
    }
    if (notificacao.post_id !== null) router.push(`/post/${notificacao.post_id}`);
    else router.push(`/usuario/${notificacao.usuario.usuario}`);
  }

  const temNaoLidas = notificacoes.some((n) => !n.lida);

  const cabecalho = (
    <View style={[styles.cabecalho, { paddingTop: insets.top + 8 }]}>
      <Pressable onPress={voltar} hitSlop={12} accessibilityRole="button" accessibilityLabel="Voltar">
        <Ionicons name="arrow-back" size={24} color={cores.texto} />
      </Pressable>
      <Text style={styles.titulo}>Notificacoes</Text>
      {temNaoLidas ? (
        <Pressable
          onPress={marcarTodas}
          disabled={marcando}
          hitSlop={8}
          accessibilityRole="button">
          <Text style={[styles.link, styles.textoPequeno, marcando && styles.desabilitado]}>
            Marcar todas como lidas
          </Text>
        </Pressable>
      ) : null}
    </View>
  );

  if (carregando) {
    return (
      <View style={styles.tela}>
        {cabecalho}
        <View style={styles.centro}>
          <ActivityIndicator />
        </View>
      </View>
    );
  }

  if (erro && notificacoes.length === 0) {
    const offline = ehOffline(erro);
    return (
      <View style={styles.tela}>
        {cabecalho}
        <View style={styles.centro}>
          <Text style={styles.tituloFalha}>
            {offline ? 'Voce esta offline' : 'Nao foi possivel carregar'}
          </Text>
          <Text style={[styles.secundario, styles.centralizado]}>
            {offline ? 'Conecte-se a internet para ver suas notificacoes.' : mensagemDeErro(erro)}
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

  return (
    <View style={styles.tela}>
      {cabecalho}
      {erro ? (
        <View style={styles.faixa}>
          <Text style={styles.textoFaixa}>
            {ehOffline(erro) ? 'Voce esta offline' : mensagemDeErro(erro)}
          </Text>
        </View>
      ) : null}
      <FlatList
        testID="notificacoes"
        data={notificacoes}
        keyExtractor={(n) => String(n.id)}
        renderItem={({ item }) => <ItemNotificacao notificacao={item} onAbrir={abrir} />}
        refreshing={atualizando}
        onRefresh={() => {
          setAtualizando(true);
          carregarInicio();
        }}
        onEndReached={carregarMais}
        onEndReachedThreshold={0.5}
        contentContainerStyle={[
          notificacoes.length === 0 && styles.listaVazia,
          { paddingBottom: insets.bottom + 16 },
        ]}
        ListEmptyComponent={
          <View style={styles.centro}>
            <Ionicons name="notifications-outline" size={48} color={cores.borda} />
            <Text style={styles.secundario}>Nenhuma notificacao</Text>
          </View>
        }
        ListFooterComponent={carregandoMais ? <ActivityIndicator style={styles.rodape} /> : null}
      />
    </View>
  );
}

function ItemNotificacao({
  notificacao,
  onAbrir,
}: {
  notificacao: Notificacao;
  onAbrir: (notificacao: Notificacao) => void;
}) {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  const { usuario, tipo, lida } = notificacao;

  return (
    <Pressable
      style={[styles.item, !lida && styles.itemNaoLido]}
      onPress={() => onAbrir(notificacao)}
      accessibilityRole="button"
      accessibilityLabel={`${usuario.nome} ${notificacao.texto}${lida ? '' : ', nao lida'}`}
      accessibilityHint={
        notificacao.post_id !== null ? 'Abre a publicacao' : `Abre o perfil de ${usuario.nome}`
      }>
      <View>
        <Avatar nome={usuario.nome} url={usuario.avatar_url} tamanho={40} />
        <View style={[styles.icone, { backgroundColor: corDoTipo(tipo, cores) }]}>
          <Ionicons name={ICONES[tipo]} size={10} color="#FFFFFF" />
        </View>
      </View>
      <View style={styles.textos}>
        <Text style={styles.texto}>
          <Text style={styles.nome}>{usuario.nome}</Text> {notificacao.texto}
        </Text>
        <Text style={styles.tempo}>{tempoRelativo(notificacao.criado_em)}</Text>
      </View>
      {lida ? null : <View style={styles.bolinha} />}
    </Pressable>
  );
}

const criarEstilos = (cores: Cores) =>
  StyleSheet.create({
    tela: { flex: 1, backgroundColor: cores.fundo },
    cabecalho: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 16,
      paddingHorizontal: 16,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: cores.borda,
    },
    titulo: { flex: 1, fontSize: 18, fontWeight: '700', color: cores.texto },
    link: { color: cores.destaque, fontWeight: '600' },
    textoPequeno: { fontSize: 13 },
    desabilitado: { opacity: 0.5 },
    centro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
    tituloFalha: { fontSize: 17, fontWeight: '600', color: cores.texto, textAlign: 'center' },
    secundario: { color: cores.textoSecundario },
    centralizado: { textAlign: 'center' },
    faixa: { backgroundColor: cores.texto, paddingVertical: 8, paddingHorizontal: 16 },
    textoFaixa: { color: cores.fundo, textAlign: 'center', fontSize: 13 },
    listaVazia: { flexGrow: 1 },
    item: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 12,
      paddingHorizontal: 16,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: cores.borda,
    },
    itemNaoLido: { backgroundColor: cores.fundoDestaque },
    icone: {
      position: 'absolute',
      right: -3,
      bottom: -3,
      width: 18,
      height: 18,
      borderRadius: 9,
      borderWidth: 2,
      borderColor: cores.fundo,
      alignItems: 'center',
      justifyContent: 'center',
    },
    textos: { flex: 1, gap: 2 },
    texto: { fontSize: 14, lineHeight: 20, color: cores.texto },
    nome: { fontWeight: '700' },
    tempo: { fontSize: 12, color: cores.textoSecundario },
    bolinha: {
      width: 8,
      height: 8,
      marginTop: 6,
      borderRadius: 4,
      backgroundColor: cores.primaria,
    },
    rodape: { paddingVertical: 16 },
  });
