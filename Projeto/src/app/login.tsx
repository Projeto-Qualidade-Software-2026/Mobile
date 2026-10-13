import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
} from 'react-native';

import { mensagemDeErro } from '@/api';
import { useSessao } from '@/sessao/SessaoProvider';
import { cores } from '@/tema';

// Entrar (POST /login) e criar conta (POST /register) na mesma tela.
export default function Login() {
  const { entrar, cadastrar } = useSessao();
  const [modo, setModo] = useState<'entrar' | 'cadastrar'>('entrar');
  const [login, setLogin] = useState('');
  const [nome, setNome] = useState('');
  const [identificador, setIdentificador] = useState('');
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [confirmacao, setConfirmacao] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const cadastro = modo === 'cadastrar';

  async function enviar() {
    setEnviando(true);
    setErro(null);
    try {
      if (cadastro) {
        await cadastrar({
          nome: nome.trim(),
          identificador_publico: identificador.trim(),
          email: email.trim(),
          senha,
          confirmacao_senha: confirmacao,
        });
      } else {
        await entrar({ login: login.trim(), senha });
      }
    } catch (e) {
      setErro(mensagemDeErro(e));
      setEnviando(false);
    }
  }

  function trocarModo() {
    setModo(cadastro ? 'entrar' : 'cadastrar');
    setErro(null);
  }

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
        <Text style={styles.titulo}>{cadastro ? 'Criar conta' : 'Entrar'}</Text>
        {cadastro ? (
          <>
            <TextInput
              style={styles.campo}
              placeholder="Nome"
              autoComplete="name"
              value={nome}
              onChangeText={setNome}
              editable={!enviando}
            />
            <TextInput
              style={styles.campo}
              placeholder="Usuario (ex.: pedro123)"
              autoCapitalize="none"
              autoComplete="username"
              value={identificador}
              onChangeText={setIdentificador}
              editable={!enviando}
            />
            <TextInput
              style={styles.campo}
              placeholder="E-mail"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
              editable={!enviando}
            />
          </>
        ) : (
          <TextInput
            style={styles.campo}
            placeholder="E-mail ou usuario"
            autoCapitalize="none"
            autoComplete="username"
            value={login}
            onChangeText={setLogin}
            editable={!enviando}
          />
        )}
        <TextInput
          style={styles.campo}
          placeholder={cadastro ? 'Senha (minimo 8 caracteres)' : 'Senha'}
          secureTextEntry
          autoComplete={cadastro ? 'new-password' : 'password'}
          value={senha}
          onChangeText={setSenha}
          onSubmitEditing={cadastro ? undefined : enviar}
          editable={!enviando}
        />
        {cadastro && (
          <TextInput
            style={styles.campo}
            placeholder="Confirmar senha"
            secureTextEntry
            autoComplete="new-password"
            value={confirmacao}
            onChangeText={setConfirmacao}
            onSubmitEditing={enviar}
            editable={!enviando}
          />
        )}
        {erro && <Text style={styles.erro}>{erro}</Text>}
        <Pressable
          style={[styles.botao, enviando && styles.botaoDesabilitado]}
          onPress={enviar}
          disabled={enviando}
          accessibilityRole="button"
          accessibilityLabel={cadastro ? 'Criar conta' : 'Entrar'}>
          {enviando ? (
            <ActivityIndicator color={cores.sobrePrimaria} />
          ) : (
            <Text style={styles.textoBotao}>{cadastro ? 'Criar conta' : 'Entrar'}</Text>
          )}
        </Pressable>
        <Pressable onPress={trocarModo} disabled={enviando} accessibilityRole="link">
          <Text style={styles.trocar}>
            {cadastro ? 'Ja tem conta? Entrar' : 'Ainda nao tem conta? Criar conta'}
          </Text>
        </Pressable>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: cores.fundo },
  form: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 24, gap: 12 },
  titulo: { fontSize: 28, fontWeight: '700', color: cores.texto, marginBottom: 12 },
  campo: {
    borderWidth: 1,
    borderColor: cores.borda,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    color: cores.texto,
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
  trocar: { color: cores.primaria, textAlign: 'center', marginTop: 8, fontWeight: '500' },
});
