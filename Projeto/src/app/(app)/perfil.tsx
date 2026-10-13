import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { api, mensagemDeErro, type Amizade } from '@/api';
import { useSessao } from '@/sessao/SessaoProvider';
import { cores } from '@/tema';

export default function Perfil() {
  const { usuario, sair, atualizarPerfil } = useSessao();
  const [amizades, setAmizades] = useState<Amizade[]>([]);
  const [solicitacoes, setSolicitacoes] = useState<Amizade[]>([]);
  const [editando, setEditando] = useState(false);
  const [nome, setNome] = useState('');
  const [identificador, setIdentificador] = useState('');
  const [idAmigo, setIdAmigo] = useState('');
  const [aviso, setAviso] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const carregarAmizades = useCallback(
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
    carregarAmizades();
  }, [carregarAmizades]);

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

  function abrirEdicao() {
    setNome(usuario!.nome);
    setIdentificador(usuario!.identificador_publico);
    setEditando(true);
  }

  async function salvarPerfil() {
    const salvou = await executar(
      () => atualizarPerfil({ nome: nome.trim(), identificador_publico: identificador.trim() }),
      'Perfil atualizado.',
    );
    if (salvou) setEditando(false);
  }

  async function enviarSolicitacao() {
    const id = Number(idAmigo);
    if (!Number.isInteger(id) || id <= 0) {
      setErro('Informe o ID numerico do usuario.');
      return;
    }
    if (await executar(() => api.amizades.enviarSolicitacao(id), 'Solicitacao enviada.')) {
      setIdAmigo('');
    }
  }

  async function aceitar(amizade: Amizade) {
    await executar(() => api.amizades.aceitar(amizade.id), 'Solicitacao aceita.');
    await carregarAmizades();
  }

  return (
    <ScrollView style={styles.tela} contentContainerStyle={styles.container}>
      {editando ? (
        <View style={styles.bloco}>
          <TextInput style={styles.campo} placeholder="Nome" value={nome} onChangeText={setNome} />
          <TextInput
            style={styles.campo}
            placeholder="Usuario"
            autoCapitalize="none"
            value={identificador}
            onChangeText={setIdentificador}
          />
          <View style={styles.linha}>
            <Pressable style={styles.botaoPrimario} onPress={salvarPerfil} accessibilityRole="button">
              <Text style={styles.textoPrimario}>Salvar</Text>
            </Pressable>
            <Pressable style={styles.botao} onPress={() => setEditando(false)} accessibilityRole="button">
              <Text style={styles.textoBotao}>Cancelar</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={styles.bloco}>
          <Text style={styles.nome}>{usuario.nome}</Text>
          <Text style={styles.secundario}>@{usuario.identificador_publico}</Text>
          <Text style={styles.secundario}>
            {amizades.length} {amizades.length === 1 ? 'amigo' : 'amigos'} · seu ID: {usuario.id}
          </Text>
          <Pressable style={styles.botao} onPress={abrirEdicao} accessibilityRole="button">
            <Text style={styles.textoBotao}>Editar perfil</Text>
          </Pressable>
        </View>
      )}

      {aviso && <Text style={styles.aviso}>{aviso}</Text>}
      {erro && <Text style={styles.erro}>{erro}</Text>}

      {solicitacoes.length > 0 && (
        <View style={styles.bloco}>
          <Text style={styles.secao}>Solicitacoes recebidas</Text>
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
      )}

      <View style={styles.bloco}>
        <Text style={styles.secao}>Amigos</Text>
        {amizades.length === 0 && <Text style={styles.secundario}>Nenhum amigo ainda.</Text>}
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
            keyboardType="number-pad"
            value={idAmigo}
            onChangeText={setIdAmigo}
          />
          <Pressable style={styles.botaoPrimario} onPress={enviarSolicitacao} accessibilityRole="button">
            <Text style={styles.textoPrimario}>Adicionar</Text>
          </Pressable>
        </View>
      </View>

      <Pressable style={styles.botao} onPress={sair} accessibilityRole="button">
        <Text style={styles.textoSair}>Sair</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  tela: { flex: 1, backgroundColor: cores.fundo },
  container: { padding: 24, gap: 20 },
  bloco: { gap: 8 },
  linha: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  nome: { fontSize: 22, fontWeight: '700', color: cores.texto },
  secundario: { color: cores.textoSecundario },
  secao: { fontSize: 16, fontWeight: '600', color: cores.texto },
  item: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  itemTexto: { color: cores.texto, flexShrink: 1 },
  aviso: { color: cores.primaria },
  erro: { color: cores.erro },
  campo: {
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
    color: cores.texto,
  },
  campoFlex: { flex: 1 },
  botao: {
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  textoBotao: { color: cores.texto, fontWeight: '600' },
  botaoPrimario: {
    backgroundColor: cores.primaria,
    borderRadius: 10,
    paddingVertical: 10,
    paddingHorizontal: 16,
    alignItems: 'center',
  },
  textoPrimario: { color: cores.sobrePrimaria, fontWeight: '600' },
  textoSair: { color: cores.erro, fontWeight: '600' },
});
