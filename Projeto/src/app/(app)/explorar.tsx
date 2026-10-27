import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { api, mensagemDeErro, type ResultadoBusca } from '@/api';
import { useEstilos, useTema } from '@/aparencia/TemaProvider';
import { Avatar } from '@/components/Avatar';
import { BotaoAmizade } from '@/components/BotaoAmizade';
import type { Cores } from '@/tema';

// Busca de pessoas pelo @ (com ou sem o simbolo) ou pelo nome, aberta pela lupa do topo.
// Cada resultado ja traz o botao de amizade certo; tocar na pessoa abre o perfil.
export default function Explorar() {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  const [termo, setTermo] = useState('');
  const [resultados, setResultados] = useState<ResultadoBusca[] | null>(null);
  const [buscando, setBuscando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  // Cada busca invalida as que ainda estejam a caminho (a pessoa continua digitando).
  const geracao = useRef(0);

  const buscar = useCallback((texto: string) => {
    const minha = ++geracao.current;
    if (!texto.trim().replace(/^@+/, '')) {
      setResultados(null);
      setBuscando(false);
      return;
    }
    setBuscando(true);
    setErro(null);
    api.usuarios.buscar(texto).then(
      (lista) => {
        if (minha === geracao.current) setResultados(lista);
      },
      (e) => {
        if (minha === geracao.current) setErro(mensagemDeErro(e));
      },
    ).finally(() => {
      if (minha === geracao.current) setBuscando(false);
    });
  }, []);

  // Espera a pessoa parar de digitar antes de chamar a API.
  useEffect(() => {
    const espera = setTimeout(() => buscar(termo), 250);
    return () => clearTimeout(espera);
  }, [termo, buscar]);

  return (
    <View style={styles.tela}>
      <View style={styles.campo}>
        <Ionicons name="search" size={18} color={cores.textoSecundario} />
        <TextInput
          style={styles.entrada}
          value={termo}
          onChangeText={setTermo}
          placeholder="Buscar pessoas pelo @ ou nome"
          placeholderTextColor={cores.textoSecundario}
          selectionColor={cores.destaque}
          autoCapitalize="none"
          autoCorrect={false}
          autoFocus
          accessibilityLabel="Buscar pessoas pelo @ ou nome"
        />
        {termo ? (
          <Pressable onPress={() => setTermo('')} hitSlop={8} accessibilityRole="button" accessibilityLabel="Limpar busca">
            <Ionicons name="close-circle" size={18} color={cores.textoSecundario} />
          </Pressable>
        ) : null}
      </View>

      {erro ? <Text style={[styles.secundario, styles.aviso]}>{erro}</Text> : null}
      {buscando && !resultados ? <ActivityIndicator style={styles.aviso} /> : null}

      <FlatList
        testID="resultados-busca"
        data={resultados ?? []}
        keyExtractor={(pessoa) => String(pessoa.id)}
        keyboardShouldPersistTaps="handled"
        renderItem={({ item }) => (
          <View style={styles.item}>
            <Pressable
              style={styles.pessoa}
              onPress={() => router.push(`/usuario/${item.usuario}`)}
              accessibilityRole="link"
              accessibilityLabel={`Ver perfil de ${item.nome}`}>
              <Avatar nome={item.nome} url={item.avatar_url} tamanho={44} />
              <View style={styles.textos}>
                <Text style={styles.nome} numberOfLines={1}>{item.nome}</Text>
                <Text style={styles.secundario} numberOfLines={1}>
                  @{item.usuario}{item.curso ? ` · ${item.curso}` : ''}
                </Text>
              </View>
            </Pressable>
            <BotaoAmizade
              amizade={item.amizade}
              amizadeId={item.amizade_id}
              usuarioId={item.id}
              nome={item.nome}
              onMudou={() => buscar(termo)}
            />
          </View>
        )}
        ListEmptyComponent={
          resultados && !buscando ? (
            <Text style={[styles.secundario, styles.aviso]}>Ninguem encontrado com “{termo.trim()}”. Confira o @.</Text>
          ) : !resultados && !buscando ? (
            <Text style={[styles.secundario, styles.aviso]}>Digite o @ ou o nome de quem voce procura.</Text>
          ) : null
        }
      />
    </View>
  );
}

const criarEstilos = (cores: Cores) =>
  StyleSheet.create({
    tela: { flex: 1, backgroundColor: cores.fundo },
    campo: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      margin: 16,
      paddingHorizontal: 14,
      borderWidth: 1,
      borderColor: cores.borda,
      borderRadius: 999,
      backgroundColor: cores.fundoComentario,
    },
    entrada: { flex: 1, paddingVertical: 10, fontSize: 15, color: cores.texto },
    aviso: { textAlign: 'center', padding: 16 },
    item: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderBottomWidth: 1,
      borderBottomColor: cores.borda,
    },
    pessoa: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
    textos: { flex: 1 },
    nome: { fontSize: 15, fontWeight: '700', color: cores.texto },
    secundario: { fontSize: 13, color: cores.textoSecundario },
  });
