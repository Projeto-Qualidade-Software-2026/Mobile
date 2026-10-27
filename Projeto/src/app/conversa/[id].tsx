import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  ApiErro,
  api,
  LIMITE_MENSAGEM,
  mensagemDeErro,
  type ArquivoLocal,
  type Conversa,
  type Mensagem,
  type Midia,
} from '@/api';
import { useEstilos, useTema } from '@/aparencia/TemaProvider';
import { Avatar } from '@/components/Avatar';
import { MidiaTelaCheia } from '@/components/MidiaTelaCheia';
import { CapaVideo } from '@/components/Video';
import { hora } from '@/lib/formatacao';
import { atualizarNaoLidas } from '@/lib/mensagensNaoLidas';
import type { Cores } from '@/tema';

// Mensagem como aparece na tela: as enviadas daqui ficam "enviando" ate o servidor
// confirmar, ou "falhou" (com reenvio) se der erro. O texto nunca se perde.
interface MensagemNaTela extends Mensagem {
  estado?: 'enviando' | 'falhou';
  // Foto/video ainda nao enviado, para reenviar igual.
  arquivoPendente?: ArquivoLocal;
}

let proximoIdLocal = -1;

function voltar() {
  if (router.canGoBack()) router.back();
  else router.replace('/mensagens');
}

export default function ConversaAberta() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const conversaId = Number(id);
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  const insets = useSafeAreaInsets();

  const [conversa, setConversa] = useState<Conversa | null>(null);
  // Mais novas primeiro: a lista e invertida, entao a mais nova fica embaixo.
  const [mensagens, setMensagens] = useState<MensagemNaTela[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [carregandoAntigas, setCarregandoAntigas] = useState(false);
  const [erro, setErro] = useState<unknown>(null);
  const [texto, setTexto] = useState('');
  const [anexo, setAnexo] = useState<ArquivoLocal | null>(null);
  // Mensagem cuja foto/video esta aberta em tela cheia.
  const [aberta, setAberta] = useState<{ midia: Midia; mensagem: MensagemNaTela } | null>(null);
  const geracao = useRef(0);

  const carregar = useCallback(() => {
    const minha = ++geracao.current;
    const atual = () => minha === geracao.current;
    return Promise.all([
      api.conversas.buscar(conversaId),
      api.conversas.listarMensagens(conversaId),
    ])
      .then(
        ([dados, pagina]) => {
          if (!atual()) return;
          setErro(null);
          setConversa(dados);
          // Mantem as enviadas daqui que ainda nao foram confirmadas.
          setMensagens((atuais) => [
            ...atuais.filter((m) => m.estado),
            ...pagina.mensagens,
          ]);
          setCursor(pagina.proximoCursor);
          // Abrir a conversa conta como ler: o contador da aba diminui.
          if (dados.nao_lidas > 0) {
            api.conversas
              .marcarLida(conversaId)
              .then(atualizarNaoLidas)
              .catch(() => {});
          }
        },
        (e) => {
          if (atual()) setErro(e);
        },
      )
      .finally(() => {
        if (atual()) setCarregando(false);
      });
  }, [conversaId]);

  // Recarrega ao voltar para a conversa (chegaram mensagens enquanto estava em outra tela).
  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  async function carregarAntigas() {
    if (!cursor || carregandoAntigas) return;
    const minha = geracao.current;
    setCarregandoAntigas(true);
    try {
      const pagina = await api.conversas.listarMensagens(conversaId, cursor);
      if (minha !== geracao.current) return;
      setMensagens((atuais) => [...atuais, ...pagina.mensagens]);
      setCursor(pagina.proximoCursor);
    } catch {
      // Rolar de novo tenta outra vez.
    } finally {
      if (minha === geracao.current) setCarregandoAntigas(false);
    }
  }

  // Envio otimista: o balao aparece na hora e o servidor confirma depois.
  async function entregar(local: MensagemNaTela) {
    try {
      const enviada = await api.conversas.enviar(
        conversaId,
        local.conteudo,
        local.arquivoPendente,
      );
      setMensagens((atuais) => atuais.map((m) => (m.id === local.id ? enviada : m)));
    } catch {
      setMensagens((atuais) =>
        atuais.map((m) => (m.id === local.id ? { ...m, estado: 'falhou' } : m)),
      );
    }
  }

  function enviar() {
    const conteudo = texto.trim();
    if ((!conteudo && !anexo) || conteudo.length > LIMITE_MENSAGEM) return;
    const local: MensagemNaTela = {
      id: proximoIdLocal--,
      conteudo,
      // Enquanto sobe, o balao mostra o arquivo local.
      midia: anexo ? { tipo: anexo.tipo, url: anexo.uri } : null,
      arquivoPendente: anexo ?? undefined,
      criado_em: new Date().toISOString(),
      de_mim: true,
      estado: 'enviando',
    };
    setMensagens((atuais) => [local, ...atuais]);
    setTexto('');
    setAnexo(null);
    entregar(local);
  }

  function reenviar(mensagem: MensagemNaTela) {
    const local = { ...mensagem, estado: 'enviando' as const };
    setMensagens((atuais) => atuais.map((m) => (m.id === mensagem.id ? local : m)));
    entregar(local);
  }

  async function escolherMidia() {
    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images', 'videos'],
      quality: 0.7,
      videoMaxDuration: 60,
    });
    if (resultado.canceled) return;
    const [arquivo] = resultado.assets;
    if (!arquivo) return;
    setAnexo({ tipo: arquivo.type === 'video' ? 'video' : 'imagem', uri: arquivo.uri });
  }

  const participante = conversa?.participante;
  const podeEnviar =
    (texto.trim().length > 0 || anexo !== null) && texto.trim().length <= LIMITE_MENSAGEM;

  const cabecalho = (
    <View style={[styles.cabecalho, { paddingTop: insets.top + 8 }]}>
      <Pressable onPress={voltar} hitSlop={12} accessibilityRole="button" accessibilityLabel="Voltar">
        <Ionicons name="arrow-back" size={24} color={cores.texto} />
      </Pressable>
      {participante ? (
        <Pressable
          style={styles.participante}
          onPress={() => router.push(`/usuario/${participante.usuario}`)}
          accessibilityRole="link"
          accessibilityLabel={`Ver perfil de ${participante.nome}`}>
          <Avatar nome={participante.nome} url={participante.avatar_url} tamanho={36} />
          <View style={styles.textosParticipante}>
            <Text style={styles.nome} numberOfLines={1}>
              {participante.nome}
            </Text>
            <Text style={styles.usuario} numberOfLines={1}>
              @{participante.usuario}
            </Text>
          </View>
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

  if (!conversa) {
    const naoEncontrada = erro instanceof ApiErro && erro.status === 404;
    return (
      <View style={styles.tela}>
        {cabecalho}
        <View style={styles.centro}>
          <Text style={styles.titulo}>
            {naoEncontrada ? 'Conversa nao encontrada' : 'Nao foi possivel carregar'}
          </Text>
          {naoEncontrada ? null : (
            <>
              <Text style={[styles.usuario, styles.centralizado]}>{mensagemDeErro(erro)}</Text>
              <Pressable
                onPress={() => {
                  setCarregando(true);
                  carregar();
                }}
                accessibilityRole="button">
                <Text style={styles.link}>Tentar novamente</Text>
              </Pressable>
            </>
          )}
        </View>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.tela}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {cabecalho}
      <FlatList
        testID="mensagens"
        inverted
        data={mensagens}
        keyExtractor={(m) => String(m.id)}
        renderItem={({ item }) => (
          <Balao
            mensagem={item}
            onReenviar={reenviar}
            onAbrirMidia={(midia) => setAberta({ midia, mensagem: item })}
          />
        )}
        contentContainerStyle={styles.lista}
        // Lista invertida: o "fim" e o topo, onde ficam as mais antigas.
        onEndReached={carregarAntigas}
        onEndReachedThreshold={0.3}
        ListFooterComponent={carregandoAntigas ? <ActivityIndicator style={styles.espaco} /> : null}
        keyboardShouldPersistTaps="handled"
      />

      <View style={[styles.barra, { paddingBottom: insets.bottom + 10 }]}>
        {anexo ? (
          <View style={styles.previa}>
            {anexo.tipo === 'video' ? (
              <View style={[styles.imagemPrevia, styles.capaVideo]} accessibilityLabel="Video anexado">
                <Ionicons name="videocam" size={22} color="#FFFFFF" />
              </View>
            ) : (
              <Image
                source={{ uri: anexo.uri }}
                style={styles.imagemPrevia}
                accessibilityLabel="Foto anexada"
              />
            )}
            <Pressable
              style={styles.removerFoto}
              onPress={() => setAnexo(null)}
              accessibilityRole="button"
              accessibilityLabel={anexo.tipo === 'video' ? 'Remover video' : 'Remover foto'}>
              <Ionicons name="close" size={12} color="#FFFFFF" />
            </Pressable>
          </View>
        ) : null}
        <View style={styles.linhaEnvio}>
          <Pressable
            onPress={escolherMidia}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Adicionar foto ou video">
            <Ionicons name="image-outline" size={22} color={cores.textoSecundario} />
          </Pressable>
          <TextInput
            style={styles.campo}
            placeholder="Escreva uma mensagem..."
            placeholderTextColor={cores.textoSecundario}
            value={texto}
            onChangeText={setTexto}
            onSubmitEditing={enviar}
            returnKeyType="send"
            maxLength={LIMITE_MENSAGEM}
          />
          <Pressable
            style={[styles.enviar, !podeEnviar && styles.desabilitado]}
            onPress={enviar}
            disabled={!podeEnviar}
            accessibilityRole="button"
            accessibilityLabel="Enviar mensagem"
            accessibilityState={{ disabled: !podeEnviar }}>
            <Ionicons name="send" size={16} color={cores.sobrePrimaria} />
          </Pressable>
        </View>
      </View>

      {aberta ? (
        <MidiaTelaCheia
          midia={aberta.midia}
          titulo={aberta.mensagem.de_mim ? 'Voce' : (participante?.nome ?? '')}
          subtitulo={hora(aberta.mensagem.criado_em)}
          onFechar={() => setAberta(null)}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

function Balao({
  mensagem,
  onReenviar,
  onAbrirMidia,
}: {
  mensagem: MensagemNaTela;
  onReenviar: (mensagem: MensagemNaTela) => void;
  onAbrirMidia: (midia: Midia) => void;
}) {
  const styles = useEstilos(criarEstilos);
  const minha = mensagem.de_mim;
  const falhou = mensagem.estado === 'falhou';

  return (
    <View style={[styles.linhaBalao, minha ? styles.direita : styles.esquerda]}>
      <Pressable
        style={[
          styles.balao,
          minha ? styles.balaoMeu : styles.balaoDele,
          mensagem.estado === 'enviando' && styles.enviando,
        ]}
        onPress={falhou ? () => onReenviar(mensagem) : undefined}
        disabled={!falhou}
        accessibilityRole={falhou ? 'button' : undefined}
        accessibilityHint={falhou ? 'Toque para reenviar' : undefined}>
        {mensagem.midia ? (
          <MidiaNoBalao midia={mensagem.midia} onAbrir={onAbrirMidia} />
        ) : null}
        {mensagem.conteudo ? (
          <Text style={[styles.textoBalao, minha && styles.textoMeu]}>{mensagem.conteudo}</Text>
        ) : null}
        <Text style={[styles.hora, minha && styles.horaMinha]}>{hora(mensagem.criado_em)}</Text>
      </Pressable>
      {falhou ? (
        <Text style={styles.falhou}>Nao enviada. Toque para reenviar.</Text>
      ) : null}
    </View>
  );
}

// Foto: a propria imagem. Video: capa escura com play (sem gerar miniatura).
// Tocar abre em tela cheia.
function MidiaNoBalao({ midia, onAbrir }: { midia: Midia; onAbrir: (midia: Midia) => void }) {
  const styles = useEstilos(criarEstilos);
  const video = midia.tipo === 'video';

  return (
    <Pressable
      onPress={() => onAbrir(midia)}
      accessibilityRole="imagebutton"
      accessibilityLabel={video ? 'Abrir video em tela cheia' : 'Abrir foto em tela cheia'}>
      {video ? (
        <CapaVideo style={styles.imagem} tamanhoPlay={48} />
      ) : (
        <Image source={{ uri: midia.url }} style={styles.imagem} />
      )}
    </Pressable>
  );
}

const criarEstilos = (cores: Cores) =>
  StyleSheet.create({
    tela: { flex: 1, backgroundColor: cores.fundo },
    cabecalho: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      paddingHorizontal: 16,
      paddingBottom: 10,
      borderBottomWidth: 1,
      borderBottomColor: cores.borda,
    },
    participante: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
    textosParticipante: { flex: 1 },
    nome: { fontSize: 15, fontWeight: '600', color: cores.texto },
    usuario: { fontSize: 12, color: cores.textoSecundario },
    centro: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24 },
    titulo: { fontSize: 17, fontWeight: '600', color: cores.texto },
    centralizado: { textAlign: 'center' },
    link: { color: cores.destaque, fontWeight: '600' },
    lista: { paddingHorizontal: 16, paddingVertical: 16, gap: 10 },
    espaco: { paddingVertical: 8 },
    linhaBalao: { gap: 4 },
    direita: { alignItems: 'flex-end' },
    esquerda: { alignItems: 'flex-start' },
    balao: { maxWidth: '75%', borderRadius: 16, paddingHorizontal: 12, paddingVertical: 8 },
    balaoMeu: { backgroundColor: cores.primaria, borderBottomRightRadius: 6 },
    balaoDele: { backgroundColor: cores.fundoComentario, borderBottomLeftRadius: 6 },
    enviando: { opacity: 0.6 },
    imagem: {
      width: 200,
      height: 150,
      borderRadius: 12,
      marginBottom: 4,
      backgroundColor: cores.borda,
    },
    textoBalao: { fontSize: 14, lineHeight: 20, color: cores.texto },
    textoMeu: { color: cores.sobrePrimaria },
    hora: { marginTop: 2, fontSize: 10, color: cores.textoSecundario },
    horaMinha: { color: 'rgba(255, 255, 255, 0.7)' },
    falhou: { fontSize: 11, color: cores.erro },
    barra: {
      gap: 8,
      paddingHorizontal: 16,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: cores.borda,
      backgroundColor: cores.fundo,
    },
    previa: { alignSelf: 'flex-start' },
    capaVideo: { alignItems: 'center', justifyContent: 'center', backgroundColor: '#1F2937' },
    imagemPrevia: { width: 64, height: 64, borderRadius: 12, backgroundColor: cores.borda },
    removerFoto: {
      position: 'absolute',
      top: -4,
      right: -4,
      width: 20,
      height: 20,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: cores.sombra,
    },
    linhaEnvio: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    campo: {
      flex: 1,
      borderWidth: 1,
      borderColor: cores.borda,
      borderRadius: 20,
      paddingHorizontal: 14,
      paddingVertical: 9,
      fontSize: 14,
      color: cores.texto,
      backgroundColor: cores.fundoComentario,
    },
    enviar: {
      width: 36,
      height: 36,
      borderRadius: 18,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: cores.primaria,
    },
    desabilitado: { opacity: 0.4 },
  });
