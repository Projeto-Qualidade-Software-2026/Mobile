import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import type { ComponentProps } from 'react';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { api, mensagemDeErro, type RelacaoAmizade } from '@/api';
import { useEstilos, useTema } from '@/aparencia/TemaProvider';
import { confirmar } from '@/lib/confirmar';
import type { Cores } from '@/tema';

type NomeIcone = ComponentProps<typeof Ionicons>['name'];

interface Props {
  amizade: RelacaoAmizade;
  // Id do registro de amizade (para aceitar, recusar, cancelar ou desfazer).
  amizadeId: number | null;
  // A pessoa do perfil ou do resultado da busca.
  usuarioId: number;
  nome: string;
  // Depois de uma acao: quem mostra o botao recarrega a relacao.
  onMudou?: () => void;
}

// Botoes de amizade, um para cada estado (os mesmos do back): adicionar, cancelar a
// solicitacao enviada, aceitar ou recusar a recebida e desfazer a amizade.
export function BotaoAmizade({ amizade, amizadeId, usuarioId, nome, onMudou }: Props) {
  const styles = useEstilos(criarEstilos);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  if (amizade === 'eu_mesmo') return null;
  const id = amizadeId ?? 0;

  async function executar(acao: () => Promise<unknown>) {
    setOcupado(true);
    setErro(null);
    try {
      await acao();
      onMudou?.();
    } catch (e) {
      setErro(mensagemDeErro(e));
    } finally {
      setOcupado(false);
    }
  }

  // Abre a conversa com o amigo; se ainda nao falaram, ela abre vazia, pronta para o "oi".
  async function conversar() {
    await executar(async () => {
      const conversa = await api.conversas.abrirCom(usuarioId);
      router.push(`/conversa/${conversa.id}`);
    });
  }

  async function desfazer() {
    const sim = await confirmar(
      `Desfazer amizade com ${nome}?`,
      'Voces deixam de ver as publicacoes um do outro e nao poderao trocar mensagens.',
      'Desfazer',
    );
    if (sim) executar(() => api.amizades.remover(id));
  }

  return (
    <View style={styles.coluna}>
      <View style={styles.linha}>
        {amizade === 'nenhuma' ? (
          <Botao rotulo="Adicionar amigo" icone="person-add-outline" destaque desabilitado={ocupado}
            onPress={() => executar(() => api.amizades.enviarSolicitacao(usuarioId))} />
        ) : amizade === 'pendente_enviada' ? (
          <>
            <Botao rotulo="Solicitacao enviada" icone="time-outline" informativo />
            <Botao rotulo="Cancelar" desabilitado={ocupado} onPress={() => executar(() => api.amizades.remover(id))} />
          </>
        ) : amizade === 'pendente_recebida' ? (
          <>
            <Botao rotulo="Aceitar" icone="checkmark" destaque desabilitado={ocupado}
              onPress={() => executar(() => api.amizades.aceitar(id))} />
            <Botao rotulo="Recusar" desabilitado={ocupado} onPress={() => executar(() => api.amizades.recusar(id))} />
          </>
        ) : (
          <>
            <Botao rotulo="Mensagem" icone="chatbubble-outline" destaque desabilitado={ocupado} onPress={conversar} />
            <Botao rotulo="Amigos" icone="people-outline" informativo />
            <Botao rotulo="Desfazer" perigo desabilitado={ocupado} onPress={desfazer} />
          </>
        )}
      </View>
      {erro ? <Text style={styles.erro}>{erro}</Text> : null}
    </View>
  );
}

function Botao({ rotulo, icone, destaque, perigo, informativo, desabilitado, onPress }: {
  rotulo: string;
  icone?: NomeIcone;
  destaque?: boolean;
  perigo?: boolean;
  // So mostra o estado (nao e clicavel).
  informativo?: boolean;
  desabilitado?: boolean;
  onPress?: () => void;
}) {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  const cor = destaque ? cores.sobrePrimaria : perigo ? cores.erro : cores.texto;
  const conteudo = (
    <>
      {icone ? <Ionicons name={icone} size={15} color={cor} /> : null}
      <Text style={[styles.rotulo, { color: cor }]}>{rotulo}</Text>
    </>
  );
  if (informativo) {
    return <View style={[styles.botao, styles.contorno]} accessible accessibilityLabel={rotulo}>{conteudo}</View>;
  }
  return (
    <Pressable
      style={[styles.botao, destaque ? styles.destaque : styles.contorno, desabilitado && styles.desabilitado]}
      onPress={onPress}
      disabled={desabilitado}
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityState={{ disabled: !!desabilitado }}>
      {conteudo}
    </Pressable>
  );
}

const criarEstilos = (cores: Cores) =>
  StyleSheet.create({
    coluna: { alignItems: 'flex-end', gap: 4 },
    linha: { flexDirection: 'row', gap: 8 },
    botao: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingHorizontal: 14,
      paddingVertical: 8,
      borderRadius: 999,
    },
    destaque: { backgroundColor: cores.primaria },
    contorno: { borderWidth: 1, borderColor: cores.borda },
    desabilitado: { opacity: 0.5 },
    rotulo: { fontSize: 13, fontWeight: '600' },
    erro: { maxWidth: 220, fontSize: 12, color: cores.erro, textAlign: 'right' },
  });
