import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { mensagemDeErro } from '@/api';
import { useSessao } from '@/sessao/SessaoProvider';
import { useEstilos, useTema } from '@/aparencia/TemaProvider';
import type { Cores } from '@/tema';

export default function Login() {
  const { cores } = useTema();
  const styles = useEstilos(criarEstilos);
  const { entrar } = useSessao();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  async function enviar() {
    setEnviando(true);
    setErro(null);
    try {
      await entrar({ email, senha });
    } catch (e) {
      setErro(mensagemDeErro(e));
      setEnviando(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.form}>
        <Text style={styles.titulo}>Entrar</Text>
        {/* Placeholder e cursor nas cores do tema: sem isso o sistema escolhe pelo tema
            do celular, e no app escuro o placeholder saia preto. */}
        <TextInput
          style={styles.campo}
          placeholder="E-mail"
          placeholderTextColor={cores.textoSecundario}
          selectionColor={cores.destaque}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          value={email}
          onChangeText={setEmail}
          editable={!enviando}
        />
        <TextInput
          style={styles.campo}
          placeholder="Senha"
          placeholderTextColor={cores.textoSecundario}
          selectionColor={cores.destaque}
          secureTextEntry
          autoComplete="password"
          value={senha}
          onChangeText={setSenha}
          onSubmitEditing={enviar}
          editable={!enviando}
        />
        {erro && <Text style={styles.erro}>{erro}</Text>}
        <Pressable
          style={[styles.botao, enviando && styles.botaoDesabilitado]}
          onPress={enviar}
          disabled={enviando}
          accessibilityRole="button">
          {enviando ? (
            <ActivityIndicator color={cores.sobrePrimaria} />
          ) : (
            <Text style={styles.textoBotao}>Entrar</Text>
          )}
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const criarEstilos = (cores: Cores) =>
  StyleSheet.create({
    container: { flex: 1, justifyContent: 'center', backgroundColor: cores.fundo },
    form: { paddingHorizontal: 24, gap: 12 },
    titulo: { fontSize: 28, fontWeight: '700', color: cores.texto, marginBottom: 12 },
    campo: {
      borderWidth: 1,
      borderColor: cores.borda,
      borderRadius: 10,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 16,
      color: cores.texto,
      backgroundColor: cores.fundoComentario,
    },
    erro: { color: cores.erro },
    botao: {
      backgroundColor: cores.primaria,
      borderRadius: 10,
      paddingVertical: 14,
      alignItems: 'center',
      marginTop: 4,
    },
    botaoDesabilitado: { opacity: 0.6 },
    textoBotao: { color: cores.sobrePrimaria, fontSize: 16, fontWeight: '600' },
  });
