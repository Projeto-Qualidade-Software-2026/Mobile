import Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import type { RelacaoAmizade } from '@/api';
import { useEstilos, useTema } from '@/aparencia/TemaProvider';
import type { Cores } from '@/tema';

interface Aparencia {
  rotulo: string;
  icone: ComponentProps<typeof Ionicons>['name'];
  // Destaque (preenchido) quando ha algo a fazer; contorno quando so informa.
  destaque: boolean;
}

const POR_AMIZADE: Record<RelacaoAmizade, Aparencia> = {
  nenhuma: { rotulo: 'Adicionar amigo', icone: 'person-add-outline', destaque: true },
  pendente_enviada: { rotulo: 'Solicitacao enviada', icone: 'time-outline', destaque: false },
  pendente_recebida: { rotulo: 'Aceitar solicitacao', icone: 'checkmark', destaque: true },
  aceita: { rotulo: 'Amigos', icone: 'people-outline', destaque: false },
  eu_mesmo: { rotulo: 'Editar perfil', icone: 'create-outline', destaque: false },
};

// O campo amizade decide qual botao aparece, sem outra chamada ao servidor.
// PENDENTE: as acoes (enviar, aceitar, desfazer) dependem das rotas de amizade,
// que nao fazem parte desta tarefa; por ora o botao so mostra o estado.
export function BotaoAmizade({ amizade }: { amizade: RelacaoAmizade }) {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  const { rotulo, icone, destaque } = POR_AMIZADE[amizade];
  const corConteudo = destaque ? cores.sobrePrimaria : cores.texto;

  return (
    <View
      style={[styles.botao, destaque ? styles.destaque : styles.contorno]}
      accessible
      accessibilityRole="button"
      accessibilityLabel={rotulo}
      accessibilityState={{ disabled: true }}>
      <Ionicons name={icone} size={15} color={corConteudo} />
      <Text style={[styles.rotulo, { color: corConteudo }]}>{rotulo}</Text>
    </View>
  );
}

const criarEstilos = (cores: Cores) =>
  StyleSheet.create({
    botao: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 6,
      paddingHorizontal: 16,
      paddingVertical: 8,
      borderRadius: 999,
    },
    destaque: { backgroundColor: cores.primaria },
    contorno: { borderWidth: 1, borderColor: cores.borda },
    rotulo: { fontSize: 13, fontWeight: '600' },
  });
