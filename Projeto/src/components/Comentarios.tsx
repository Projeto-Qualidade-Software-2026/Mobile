import Ionicons from '@expo/vector-icons/Ionicons';
import { useCallback, useEffect, useState, type Ref } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { api, mensagemDeErro, type Comentario } from '@/api';
import { Avatar } from '@/components/Avatar';
import { tempoRelativo } from '@/lib/formatacao';
import { useSessao } from '@/sessao/SessaoProvider';
import { useEstilos, useTema } from '@/aparencia/TemaProvider';
import type { Cores } from '@/tema';

// Pagina pequena por padrao: no feed os comentarios abrem abaixo do post.
const POR_PAGINA = 5;

interface Props {
  postId: number;
  onComentado: () => void;
  porPagina?: number;
  // Para quem estiver fora focar o campo (ex.: balao do post aberto).
  campoRef?: Ref<TextInput>;
}

// Conversa do post: mais antigos primeiro; "Ver mais" traz os seguintes.
export function Comentarios({ postId, onComentado, porPagina = POR_PAGINA, campoRef }: Props) {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  const { usuario } = useSessao();
  const [comentarios, setComentarios] = useState<Comentario[]>([]);
  // Enviados aqui que ainda nao chegaram por paginacao: ficam no fim da conversa.
  const [enviados, setEnviados] = useState<Comentario[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [carregandoMais, setCarregandoMais] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);

  const receber = useCallback((pagina: Comentario[], proximo: string | null) => {
    setComentarios((atuais) => [...atuais, ...pagina]);
    setEnviados((atuais) => atuais.filter((c) => !pagina.some((p) => p.id === c.id)));
    setCursor(proximo);
  }, []);

  const carregarInicio = useCallback(
    () =>
      api.comentarios
        .listar(postId, null, porPagina)
        .then(
          (pagina) => {
            setErro(null);
            receber(pagina.comentarios, pagina.proximoCursor);
          },
          (e) => setErro(mensagemDeErro(e)),
        )
        .finally(() => setCarregando(false)),
    [postId, porPagina, receber],
  );

  useEffect(() => {
    carregarInicio();
  }, [carregarInicio]);

  async function carregarMais() {
    if (!cursor || carregandoMais) return;
    setCarregandoMais(true);
    try {
      const pagina = await api.comentarios.listar(postId, cursor, porPagina);
      receber(pagina.comentarios, pagina.proximoCursor);
    } catch {
      // Mantem o botao "Ver mais" para tentar de novo.
    } finally {
      setCarregandoMais(false);
    }
  }

  async function enviar() {
    const conteudo = texto.trim();
    if (!conteudo || enviando) return;
    setEnviando(true);
    setErroEnvio(null);
    try {
      const novo = await api.comentarios.criar(postId, conteudo);
      setEnviados((atuais) => [...atuais, novo]);
      setTexto('');
      onComentado();
    } catch (e) {
      // O texto fica no campo para reenviar.
      setErroEnvio(mensagemDeErro(e));
    } finally {
      setEnviando(false);
    }
  }

  const visiveis = [...comentarios, ...enviados];
  const podeEnviar = texto.trim().length > 0 && !enviando;

  return (
    <View style={styles.secao}>
      {carregando ? (
        <ActivityIndicator style={styles.espaco} />
      ) : erro ? (
        <View style={styles.linhaErro}>
          <Text style={styles.textoErro}>{erro}</Text>
          <Pressable
            onPress={() => {
              setCarregando(true);
              carregarInicio();
            }}
            accessibilityRole="button">
            <Text style={styles.link}>Tentar novamente</Text>
          </Pressable>
        </View>
      ) : (
        <>
          {visiveis.length === 0 ? (
            <Text style={styles.vazio}>Nenhum comentario ainda. Seja o primeiro!</Text>
          ) : null}
          {visiveis.map((comentario) => (
            <ItemComentario key={comentario.id} comentario={comentario} />
          ))}
          {cursor ? (
            <Pressable onPress={carregarMais} disabled={carregandoMais} accessibilityRole="button">
              {carregandoMais ? (
                <ActivityIndicator />
              ) : (
                <Text style={[styles.link, styles.verMais]}>Ver mais comentarios</Text>
              )}
            </Pressable>
          ) : null}
        </>
      )}

      <View style={styles.escrever}>
        {usuario ? <Avatar nome={usuario.nome} url={usuario.avatar_url ?? null} tamanho={32} /> : null}
        <TextInput
          ref={campoRef}
          style={styles.campo}
          placeholder="Escreva um comentario..."
          placeholderTextColor={cores.textoSecundario}
          value={texto}
          onChangeText={setTexto}
          editable={!enviando}
          onSubmitEditing={() => {
            enviar();
          }}
          returnKeyType="send"
        />
        <Pressable
          onPress={() => {
            enviar();
          }}
          disabled={!podeEnviar}
          hitSlop={10}
          accessibilityRole="button"
          accessibilityLabel="Enviar comentario"
          accessibilityState={{ disabled: !podeEnviar }}>
          {enviando ? (
            <ActivityIndicator color={cores.destaque} />
          ) : (
            <Ionicons
              name="send-outline"
              size={20}
              color={podeEnviar ? cores.destaque : cores.textoSecundario}
            />
          )}
        </Pressable>
      </View>
      {erroEnvio ? <Text style={styles.textoErro}>{erroEnvio}</Text> : null}
    </View>
  );
}

function ItemComentario({ comentario }: { comentario: Comentario }) {
  const styles = useEstilos(criarEstilos);
  return (
    <View style={styles.item}>
      <Avatar nome={comentario.autor.nome} url={comentario.autor.avatar_url} tamanho={32} />
      <View style={styles.balao}>
        <Text>
          <Text style={styles.nome}>{comentario.autor.nome}</Text>
          <Text style={styles.tempo}>
            {'  '}
            {tempoRelativo(comentario.criado_em)}
          </Text>
        </Text>
        <Text style={styles.conteudo}>{comentario.conteudo}</Text>
      </View>
    </View>
  );
}

const criarEstilos = (cores: Cores) =>
  StyleSheet.create({
    secao: {
      gap: 10,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: cores.borda,
    },
    espaco: { paddingVertical: 8 },
    item: { flexDirection: 'row', gap: 10 },
    balao: {
      flex: 1,
      gap: 2,
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 12,
      backgroundColor: cores.fundoComentario,
    },
    nome: { fontSize: 14, fontWeight: '700', color: cores.texto },
    tempo: { fontSize: 12, color: cores.textoSecundario },
    conteudo: { fontSize: 14, lineHeight: 20, color: cores.texto },
    vazio: { color: cores.textoSecundario, fontSize: 14 },
    verMais: { fontSize: 14 },
    link: { color: cores.destaque, fontWeight: '600' },
    linhaErro: { gap: 6 },
    textoErro: { color: cores.erro, fontSize: 13 },
    escrever: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    campo: {
      flex: 1,
      borderWidth: 1,
      borderColor: cores.borda,
      borderRadius: 20,
      paddingHorizontal: 14,
      paddingVertical: 8,
      fontSize: 14,
      color: cores.texto,
      backgroundColor: cores.fundoComentario,
    },
  });
