import Ionicons from '@expo/vector-icons/Ionicons';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  Image,
  KeyboardAvoidingView,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { api, LIMITES_PERFIL, mensagemDeErro, type ArquivoLocal } from '@/api';
import { useEstilos, useTema } from '@/aparencia/TemaProvider';
import { Avatar } from '@/components/Avatar';
import { useSessao } from '@/sessao/SessaoProvider';
import type { Cores } from '@/tema';

interface Campos {
  nome: string;
  identificador: string;
  curso: string;
  ano: string;
  bio: string;
}

// Folha "Editar perfil", como no prototipo: foto, nome, @, curso, ano/periodo e bio.
// Nome e @ vao para o back real (PUT /perfil); o resto, que o back ainda nao tem,
// vai para a rota simulada (PUT /usuarios/me).
export default function EditarPerfil() {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  const insets = useSafeAreaInsets();
  const { usuario, atualizarPerfil } = useSessao();

  const [campos, setCampos] = useState<Campos | null>(null);
  const [fotoAtual, setFotoAtual] = useState<string | null>(null);
  const [fotoNova, setFotoNova] = useState<ArquivoLocal | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erroAoCarregar, setErroAoCarregar] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [erroAoSalvar, setErroAoSalvar] = useState<string | null>(null);

  const [subida] = useState(() => new Animated.Value(1));
  useEffect(() => {
    Animated.timing(subida, { toValue: 0, duration: 220, useNativeDriver: true }).start();
  }, [subida]);

  // Curso, ano e bio vem do perfil (o usuario do login nao tem esses campos).
  const carregar = useCallback(() => {
    if (!usuario) return;
    api.usuarios.buscarPerfil(usuario.identificador_publico).then(
      (perfil) => {
        setCampos({
          nome: perfil.nome,
          identificador: perfil.usuario,
          curso: perfil.curso ?? '',
          ano: perfil.ano ?? '',
          bio: perfil.bio,
        });
        setFotoAtual(perfil.avatar_url);
        setErroAoCarregar(null);
        setCarregando(false);
      },
      (e) => {
        setErroAoCarregar(mensagemDeErro(e));
        setCarregando(false);
      },
    );
  }, [usuario]);

  useEffect(() => {
    carregar();
  }, [carregar]);

  function fechar() {
    if (!salvando) router.back();
  }

  function alterar(campo: keyof Campos, valor: string) {
    setCampos((atuais) => (atuais ? { ...atuais, [campo]: valor } : atuais));
  }

  async function escolherFoto() {
    const resultado = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      quality: 0.7,
      allowsEditing: true,
      aspect: [1, 1],
    });
    if (resultado.canceled) return;
    const [arquivo] = resultado.assets;
    if (arquivo) setFotoNova({ tipo: 'imagem', uri: arquivo.uri });
  }

  const podeSalvar =
    !!campos &&
    campos.nome.trim().length > 0 &&
    campos.identificador.trim().length > 0 &&
    !salvando;

  // Em falha, tudo o que foi digitado continua nos campos.
  async function salvar() {
    if (!campos || !podeSalvar) return;
    setSalvando(true);
    setErroAoSalvar(null);
    try {
      // Primeiro o back real: se o @ ja estiver em uso, nada mais e salvo.
      const nome = campos.nome.trim();
      const identificador = campos.identificador.trim();
      if (nome !== usuario?.nome || identificador !== usuario?.identificador_publico) {
        await atualizarPerfil({ nome, identificador_publico: identificador });
      }
      await api.usuarios.atualizarExtrasPerfil(
        {
          curso: campos.curso.trim() || null,
          ano: campos.ano.trim() || null,
          bio: campos.bio.trim(),
        },
        fotoNova,
      );
      router.back();
    } catch (e) {
      setErroAoSalvar(mensagemDeErro(e));
      setSalvando(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.tela} behavior="padding">
      <Pressable
        style={styles.fundo}
        onPress={fechar}
        accessibilityLabel="Fechar edicao do perfil"
        accessibilityRole="button"
      />

      <Animated.View
        style={[
          styles.folha,
          { paddingBottom: insets.bottom + 12 },
          {
            transform: [
              { translateY: subida.interpolate({ inputRange: [0, 1], outputRange: [0, 500] }) },
            ],
          },
        ]}>
        <View style={styles.cabecalho}>
          <Pressable
            onPress={fechar}
            disabled={salvando}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel="Fechar">
            <Ionicons name="close" size={24} color={cores.textoSecundario} />
          </Pressable>
          <Text style={styles.titulo}>Editar perfil</Text>
          <Pressable
            style={[styles.botao, !podeSalvar && styles.botaoDesabilitado]}
            onPress={() => {
              salvar();
            }}
            disabled={!podeSalvar}
            accessibilityRole="button"
            accessibilityState={{ disabled: !podeSalvar }}>
            {salvando ? (
              <ActivityIndicator color={cores.sobrePrimaria} />
            ) : (
              <Text style={styles.textoBotao}>Salvar</Text>
            )}
          </Pressable>
        </View>

        {carregando ? (
          <ActivityIndicator style={styles.espaco} />
        ) : !campos ? (
          <View style={styles.centro}>
            <Text style={styles.textoErro}>{erroAoCarregar}</Text>
            <Pressable
              onPress={() => {
                setCarregando(true);
                carregar();
              }}
              accessibilityRole="button">
              <Text style={styles.link}>Tentar novamente</Text>
            </Pressable>
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.corpo} keyboardShouldPersistTaps="handled">
            <View style={styles.foto}>
              <Pressable
                onPress={escolherFoto}
                disabled={salvando}
                accessibilityRole="button"
                accessibilityLabel="Alterar foto">
                {fotoNova ? (
                  <Image
                    source={{ uri: fotoNova.uri }}
                    style={styles.fotoNova}
                    accessibilityLabel="Foto nova"
                  />
                ) : (
                  <Avatar nome={campos.nome || '?'} url={fotoAtual} tamanho={80} />
                )}
                <View style={styles.lapis}>
                  <Ionicons name="create-outline" size={12} color={cores.sobrePrimaria} />
                </View>
              </Pressable>
              <Text style={styles.dica}>Toque na foto para alterar</Text>
            </View>

            <Campo
              rotulo="Nome completo"
              valor={campos.nome}
              limite={LIMITES_PERFIL.nome}
              onChange={(v) => alterar('nome', v)}
              editavel={!salvando}
            />
            <Campo
              rotulo="Usuario"
              valor={campos.identificador}
              limite={LIMITES_PERFIL.identificador}
              onChange={(v) => alterar('identificador', v)}
              editavel={!salvando}
              semMaiusculas
            />
            <Campo
              rotulo="Curso"
              valor={campos.curso}
              limite={LIMITES_PERFIL.curso}
              onChange={(v) => alterar('curso', v)}
              editavel={!salvando}
            />
            <Campo
              rotulo="Ano / Periodo"
              valor={campos.ano}
              limite={LIMITES_PERFIL.ano}
              onChange={(v) => alterar('ano', v)}
              editavel={!salvando}
            />
            <Campo
              rotulo="Bio"
              valor={campos.bio}
              limite={LIMITES_PERFIL.bio}
              onChange={(v) => alterar('bio', v)}
              editavel={!salvando}
              multilinha
            />

            {erroAoSalvar ? (
              <View style={styles.aviso} accessibilityLiveRegion="polite">
                <Text style={styles.textoErro}>{erroAoSalvar}</Text>
              </View>
            ) : null}
          </ScrollView>
        )}
      </Animated.View>
    </KeyboardAvoidingView>
  );
}

function Campo({
  rotulo,
  valor,
  limite,
  onChange,
  editavel,
  multilinha,
  semMaiusculas,
}: {
  rotulo: string;
  valor: string;
  limite: number;
  onChange: (valor: string) => void;
  editavel: boolean;
  multilinha?: boolean;
  semMaiusculas?: boolean;
}) {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);

  return (
    <View style={styles.campo}>
      <View style={styles.linhaRotulo}>
        <Text style={styles.rotulo}>{rotulo}</Text>
        {multilinha ? (
          <Text style={styles.contador}>
            {valor.length}/{limite}
          </Text>
        ) : null}
      </View>
      <TextInput
        style={[styles.entrada, multilinha && styles.entradaMultilinha]}
        value={valor}
        onChangeText={onChange}
        maxLength={limite}
        multiline={multilinha}
        textAlignVertical={multilinha ? 'top' : 'center'}
        editable={editavel}
        autoCapitalize={semMaiusculas ? 'none' : 'sentences'}
        selectionColor={cores.destaque}
        accessibilityLabel={rotulo}
        placeholderTextColor={cores.textoSecundario}
      />
    </View>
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
      maxHeight: '90%',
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
    titulo: { fontSize: 16, fontWeight: '700', color: cores.textoMarca },
    botao: {
      minWidth: 84,
      alignItems: 'center',
      backgroundColor: cores.primaria,
      borderRadius: 18,
      paddingHorizontal: 18,
      paddingVertical: 8,
    },
    botaoDesabilitado: { opacity: 0.4 },
    textoBotao: { color: cores.sobrePrimaria, fontSize: 15, fontWeight: '600' },
    espaco: { paddingVertical: 40 },
    centro: { alignItems: 'center', gap: 12, padding: 24 },
    link: { color: cores.destaque, fontWeight: '600' },
    corpo: { padding: 20, gap: 16 },
    foto: { alignItems: 'center', gap: 8 },
    fotoNova: { width: 80, height: 80, borderRadius: 40, backgroundColor: cores.borda },
    lapis: {
      position: 'absolute',
      right: 0,
      bottom: 0,
      width: 24,
      height: 24,
      borderRadius: 12,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: cores.primaria,
    },
    dica: { fontSize: 12, color: cores.textoSecundario },
    campo: { gap: 4 },
    linhaRotulo: { flexDirection: 'row', justifyContent: 'space-between' },
    rotulo: { fontSize: 12, fontWeight: '500', color: cores.textoSecundario },
    contador: { fontSize: 12, color: cores.textoSecundario },
    entrada: {
      borderWidth: 1,
      borderColor: cores.borda,
      borderRadius: 12,
      paddingHorizontal: 12,
      paddingVertical: 10,
      fontSize: 15,
      color: cores.texto,
      backgroundColor: cores.fundoComentario,
    },
    entradaMultilinha: { minHeight: 84 },
    aviso: { padding: 12, borderRadius: 10, backgroundColor: cores.fundoErro },
    textoErro: { color: cores.erro },
  });
