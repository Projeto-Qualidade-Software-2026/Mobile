import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  KeyboardAvoidingView,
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
  CODIGOS_POSTAGEM,
  LIMITE_CONTEUDO,
  mensagemDeErro,
  type ArquivoLocal,
  type MotivoReprovacao,
} from '@/api';
import { Avatar } from '@/components/Avatar';
import { CapaVideo } from '@/components/Video';
import { useSessao } from '@/sessao/SessaoProvider';
import { useEstilos, useTema } from '@/aparencia/TemaProvider';
import type { Cores } from '@/tema';

const NOMES_MOTIVO: Record<MotivoReprovacao, string> = {
  violencia: 'Violencia',
  odio: 'Discurso de odio',
  assedio: 'Assedio',
  conteudo_perigoso: 'Conteudo perigoso',
  outro: 'Outro',
};

type Falha =
  | { tipo: 'reprovado'; mensagem: string; motivo: string | null }
  | { tipo: 'indisponivel'; mensagem: string }
  | { tipo: 'outra'; mensagem: string };

function interpretarFalha(erro: unknown): Falha {
  if (erro instanceof ApiErro && erro.codigo === CODIGOS_POSTAGEM.reprovado) {
    const motivo = erro.motivo ? (NOMES_MOTIVO[erro.motivo as MotivoReprovacao] ?? null) : null;
    return { tipo: 'reprovado', mensagem: erro.message, motivo };
  }
  if (erro instanceof ApiErro && erro.codigo === CODIGOS_POSTAGEM.moderacaoIndisponivel) {
    return { tipo: 'indisponivel', mensagem: erro.message };
  }
  return { tipo: 'outra', mensagem: mensagemDeErro(erro) };
}

// Folha que sobe por cima do feed, como no mockup.
export default function NovaPostagem() {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  const { usuario } = useSessao();
  const insets = useSafeAreaInsets();
  const [texto, setTexto] = useState('');
  const [anexo, setAnexo] = useState<ArquivoLocal | null>(null);
  const [analisando, setAnalisando] = useState(false);
  const [falha, setFalha] = useState<Falha | null>(null);

  const [subida] = useState(() => new Animated.Value(1));
  useEffect(() => {
    Animated.timing(subida, { toValue: 0, duration: 220, useNativeDriver: true }).start();
  }, [subida]);

  const tamanho = texto.trim().length;
  const passouLimite = tamanho > LIMITE_CONTEUDO;
  const podePublicar = tamanho > 0 && !passouLimite && !analisando;

  function fechar() {
    if (!analisando) router.back();
  }

  // Em qualquer falha o texto (e a foto/video) ficam: redigitar no celular e pior ainda.
  async function publicar() {
    if (!podePublicar) return;
    setAnalisando(true);
    setFalha(null);
    try {
      // 201: a api avisa o feed, que insere o post no topo.
      await api.posts.criarPostagem(texto.trim(), anexo);
      router.back();
    } catch (e) {
      setFalha(interpretarFalha(e));
      setAnalisando(false);
    }
  }

  // O botao so dispara o envio; o andamento aparece pelo estado "analisando".
  function enviar() {
    publicar();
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
    if (falha?.tipo === 'reprovado') setFalha(null);
  }

  return (
    <KeyboardAvoidingView style={styles.tela} behavior="padding">
      <Pressable
        style={styles.fundo}
        onPress={fechar}
        accessibilityLabel="Fechar nova publicacao"
        accessibilityRole="button"
      />

      <Animated.View
        style={[
          styles.folha,
          { paddingBottom: insets.bottom + 12 },
          { transform: [{ translateY: subida.interpolate({ inputRange: [0, 1], outputRange: [0, 400] }) }] },
        ]}>
        <View style={styles.cabecalho}>
          <Pressable
            onPress={fechar}
            disabled={analisando}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Fechar">
            <Ionicons name="close" size={24} color={cores.textoSecundario} />
          </Pressable>
          <Text style={styles.titulo}>Nova publicacao</Text>
          <Pressable
            style={[styles.botao, !podePublicar && styles.botaoDesabilitado]}
            onPress={enviar}
            disabled={!podePublicar}
            accessibilityRole="button"
            accessibilityState={{ disabled: !podePublicar }}>
            <Text style={styles.textoBotao}>Publicar</Text>
          </Pressable>
        </View>

        <View style={styles.corpo}>
          {usuario ? <Avatar nome={usuario.nome} url={usuario.avatar_url ?? null} tamanho={56} /> : null}
          <View style={styles.colunaTexto}>
            <TextInput
              style={styles.campo}
              placeholder="O que esta acontecendo na Toledo?"
              placeholderTextColor={cores.textoSecundario}
              multiline
              autoFocus
              textAlignVertical="top"
              value={texto}
              onChangeText={(novo) => {
                setTexto(novo);
                // Ao editar, a reprovacao anterior deixa de valer para o texto atual.
                if (falha?.tipo === 'reprovado') setFalha(null);
              }}
              editable={!analisando}
            />
            {anexo ? (
              <View>
                {anexo.tipo === 'video' ? (
                  <View accessible accessibilityLabel="Video anexado">
                    <CapaVideo style={styles.previa} />
                  </View>
                ) : (
                  <Image
                    source={{ uri: anexo.uri }}
                    style={styles.previa}
                    accessibilityLabel="Foto anexada"
                  />
                )}
                <Pressable
                  style={styles.removerFoto}
                  onPress={() => setAnexo(null)}
                  disabled={analisando}
                  accessibilityRole="button"
                  accessibilityLabel={anexo.tipo === 'video' ? 'Remover video' : 'Remover foto'}>
                  <Ionicons name="close" size={16} color={cores.sobrePrimaria} />
                </Pressable>
              </View>
            ) : null}
          </View>
        </View>

        {analisando ? (
          <View style={styles.aviso} accessibilityLiveRegion="polite">
            <ActivityIndicator color={cores.destaque} />
            <Text style={styles.textoAviso}>Analisando seu post...</Text>
          </View>
        ) : null}

        {falha ? (
          <View style={[styles.aviso, styles.avisoErro]} accessibilityLiveRegion="polite">
            <View style={styles.textosAviso}>
              <Text style={styles.textoErro}>{falha.mensagem}</Text>
              {falha.tipo === 'reprovado' && falha.motivo ? (
                <Text style={styles.textoErro}>Motivo: {falha.motivo}</Text>
              ) : null}
            </View>
            {falha.tipo === 'indisponivel' ? (
              <Pressable onPress={enviar} accessibilityRole="button">
                <Text style={styles.link}>Tentar de novo</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        <View style={styles.rodape}>
          <Pressable
            onPress={escolherMidia}
            disabled={analisando}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Adicionar foto ou video">
            <Ionicons name="image-outline" size={24} color={cores.destaque} />
          </Pressable>
          <Text
            style={[styles.contador, passouLimite && styles.contadorExcedido]}
            accessibilityLabel={`${tamanho} de ${LIMITE_CONTEUDO} caracteres`}>
            {tamanho}/{LIMITE_CONTEUDO}
          </Text>
        </View>
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

const criarEstilos = (cores: Cores) =>
  StyleSheet.create({
    tela: { flex: 1, justifyContent: 'flex-end' },
    fundo: { ...StyleSheet.absoluteFill, backgroundColor: cores.sombra },
    folha: {
      backgroundColor: cores.fundo,
      borderTopLeftRadius: 20,
      borderTopRightRadius: 20,
      maxHeight: '85%',
    },
    cabecalho: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: cores.borda,
    },
    titulo: { fontSize: 16, fontWeight: '700', color: cores.texto },
    botao: {
      backgroundColor: cores.primaria,
      borderRadius: 18,
      paddingHorizontal: 18,
      paddingVertical: 8,
    },
    botaoDesabilitado: { opacity: 0.4 },
    textoBotao: { color: cores.sobrePrimaria, fontSize: 15, fontWeight: '600' },
    corpo: { flexDirection: 'row', gap: 12, padding: 16 },
    colunaTexto: { flex: 1, gap: 12 },
    campo: { minHeight: 80, maxHeight: 200, fontSize: 16, lineHeight: 22, color: cores.texto },
    previa: { width: '100%', aspectRatio: 16 / 10, borderRadius: 12, backgroundColor: cores.borda },
    removerFoto: {
      position: 'absolute',
      top: 8,
      right: 8,
      width: 28,
      height: 28,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: cores.sombra,
    },
    aviso: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginHorizontal: 16,
      marginBottom: 8,
      padding: 12,
      borderRadius: 10,
      backgroundColor: cores.borda,
    },
    avisoErro: { backgroundColor: cores.fundoErro },
    textosAviso: { flex: 1, gap: 2 },
    textoAviso: { color: cores.texto },
    textoErro: { color: cores.erro },
    link: { color: cores.destaque, fontWeight: '600' },
    rodape: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 16,
      paddingTop: 4,
    },
    contador: { color: cores.textoSecundario },
    contadorExcedido: { color: cores.erro, fontWeight: '600' },
  });
