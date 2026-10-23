import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { api, mensagemDeErro, type Amizade } from '@/api';
import { useEstilos, useTema } from '@/aparencia/TemaProvider';
import { TelaPerfil } from '@/components/TelaPerfil';
import { useSessao } from '@/sessao/SessaoProvider';
import type { Cores } from '@/tema';

// A aba Perfil e o proprio perfil (o mesmo de tocar na propria foto), no layout do
// prototipo. Abaixo dos numeros, as amizades do back: seu ID, solicitacoes recebidas,
// amigos e "Adicionar" pelo ID (o back ainda nao tem busca de usuarios). E o "Sair".
export default function Perfil() {
  const { usuario, sair } = useSessao();
  if (!usuario) return null;

  return (
    <TelaPerfil
      usuario={usuario.identificador_publico}
      extraCabecalho={<Amizades onSair={sair} />}
    />
  );
}

function Amizades({ onSair }: { onSair: () => void }) {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  const { usuario } = useSessao();
  const [amizades, setAmizades] = useState<Amizade[]>([]);
  const [solicitacoes, setSolicitacoes] = useState<Amizade[]>([]);
  const [idAmigo, setIdAmigo] = useState('');
  const [aviso, setAviso] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(
    () =>
      Promise.all([api.amizades.listar(), api.amizades.solicitacoesRecebidas()]).then(
        ([aceitas, pendentes]) => {
          setAmizades(aceitas);
          setSolicitacoes(pendentes);
        },
        (e) => setErro(mensagemDeErro(e)),
      ),
    [],
  );

  useEffect(() => {
    carregar();
  }, [carregar]);

  if (!usuario) return null;

  async function executar(acao: () => Promise<unknown>, sucesso: string) {
    setErro(null);
    setAviso(null);
    try {
      await acao();
      setAviso(sucesso);
      return true;
    } catch (e) {
      setErro(mensagemDeErro(e));
      return false;
    }
  }

  async function enviarSolicitacao() {
    const id = Number(idAmigo);
    if (!Number.isInteger(id) || id <= 0) {
      setAviso(null);
      setErro('Informe o ID numerico do usuario.');
      return;
    }
    if (await executar(() => api.amizades.enviarSolicitacao(id), 'Solicitacao enviada.')) {
      setIdAmigo('');
    }
  }

  async function aceitar(amizade: Amizade) {
    await executar(() => api.amizades.aceitar(amizade.id), 'Solicitacao aceita.');
    await carregar();
  }

  return (
    <View style={styles.bloco}>
      <Text style={styles.secundario}>
        {amizades.length} {amizades.length === 1 ? 'amigo' : 'amigos'} · seu ID: {usuario.id}
      </Text>

      {aviso ? <Text style={styles.aviso}>{aviso}</Text> : null}
      {erro ? <Text style={styles.erro}>{erro}</Text> : null}

      {solicitacoes.length > 0 ? (
        <View style={styles.secao}>
          <Text style={styles.tituloSecao}>Solicitacoes recebidas</Text>
          {solicitacoes.map((s) => (
            <View key={s.id} style={styles.item}>
              <Text style={styles.itemTexto}>
                {s.solicitante?.name ?? 'Usuario'} @{s.solicitante?.identificador_publico}
              </Text>
              <Pressable
                style={styles.botaoPrimario}
                onPress={() => aceitar(s)}
                accessibilityRole="button"
                accessibilityLabel={`Aceitar ${s.solicitante?.name ?? 'solicitacao'}`}>
                <Text style={styles.textoPrimario}>Aceitar</Text>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      <View style={styles.secao}>
        <Text style={styles.tituloSecao}>Amigos</Text>
        {amizades.length === 0 ? <Text style={styles.secundario}>Nenhum amigo ainda.</Text> : null}
        {amizades.map((a) => {
          const amigo = api.amizades.amigoDe(a, usuario);
          return (
            <Text key={a.id} style={styles.itemTexto}>
              {amigo?.name} @{amigo?.identificador_publico}
            </Text>
          );
        })}
        {/* O back ainda nao tem busca de usuarios: a solicitacao vai pelo ID. */}
        <View style={styles.linha}>
          <TextInput
            style={[styles.campo, styles.campoFlex]}
            placeholder="ID do usuario"
            placeholderTextColor={cores.textoSecundario}
            selectionColor={cores.destaque}
            keyboardType="number-pad"
            value={idAmigo}
            onChangeText={setIdAmigo}
          />
          <Pressable
            style={styles.botaoPrimario}
            onPress={enviarSolicitacao}
            accessibilityRole="button">
            <Text style={styles.textoPrimario}>Adicionar</Text>
          </Pressable>
        </View>
      </View>

      <Pressable style={styles.botaoSair} onPress={onSair} accessibilityRole="button">
        <Text style={styles.textoSair}>Sair</Text>
      </Pressable>
    </View>
  );
}

const criarEstilos = (cores: Cores) =>
  StyleSheet.create({
    bloco: { marginTop: 12, gap: 12 },
    secao: { gap: 8 },
    tituloSecao: { fontSize: 15, fontWeight: '700', color: cores.textoMarca },
    secundario: { fontSize: 13, color: cores.textoSecundario },
    item: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    itemTexto: { flexShrink: 1, fontSize: 14, color: cores.texto },
    aviso: { color: cores.destaque },
    erro: { color: cores.erro },
    linha: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    campo: {
      borderWidth: 1,
      borderColor: cores.borda,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 9,
      fontSize: 15,
      color: cores.texto,
      backgroundColor: cores.fundoComentario,
    },
    campoFlex: { flex: 1 },
    botaoPrimario: {
      backgroundColor: cores.primaria,
      borderRadius: 10,
      paddingVertical: 9,
      paddingHorizontal: 16,
      alignItems: 'center',
    },
    textoPrimario: { color: cores.sobrePrimaria, fontWeight: '600' },
    botaoSair: {
      alignSelf: 'stretch',
      marginTop: 4,
      borderWidth: 1,
      borderColor: cores.borda,
      borderRadius: 10,
      paddingVertical: 10,
      alignItems: 'center',
    },
    textoSair: { color: cores.erro, fontWeight: '600' },
  });
