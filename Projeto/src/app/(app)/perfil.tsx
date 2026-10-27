import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { api, mensagemDeErro, type Amizade, type UsuarioAmizade } from '@/api';
import { useEstilos } from '@/aparencia/TemaProvider';
import { Avatar } from '@/components/Avatar';
import { TelaPerfil } from '@/components/TelaPerfil';
import { confirmar } from '@/lib/confirmar';
import { useSessao } from '@/sessao/SessaoProvider';
import type { Cores } from '@/tema';

// A aba Perfil e o proprio perfil (o mesmo de tocar na propria foto), no layout do
// prototipo. Abaixo dos numeros, as amizades do back: solicitacoes recebidas (aceitar ou
// recusar), enviadas (cancelar) e amigos (mensagem e desfazer). Novos amigos se acham pela busca.
// E o "Sair".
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
  const styles = useEstilos(criarEstilos);
  const { usuario } = useSessao();
  const [amizades, setAmizades] = useState<Amizade[]>([]);
  const [recebidas, setRecebidas] = useState<Amizade[]>([]);
  const [enviadas, setEnviadas] = useState<Amizade[]>([]);
  const [aviso, setAviso] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  const carregar = useCallback(
    () =>
      Promise.all([
        api.amizades.listar(),
        api.amizades.solicitacoesRecebidas(),
        api.amizades.solicitacoesEnviadas(),
      ]).then(
        ([aceitas, pendentes, minhas]) => {
          setAmizades(aceitas);
          setRecebidas(pendentes);
          setEnviadas(minhas);
        },
        (e) => setErro(mensagemDeErro(e)),
      ),
    [],
  );

  // Recarrega as amizades sempre que a aba volta a aparecer.
  useFocusEffect(
    useCallback(() => {
      carregar();
    }, [carregar]),
  );

  if (!usuario) return null;

  async function executar(acao: () => Promise<unknown>, sucesso: string) {
    setErro(null);
    setAviso(null);
    try {
      await acao();
      setAviso(sucesso);
      await carregar();
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }

  async function conversar(usuarioId: number) {
    setErro(null);
    try {
      const conversa = await api.conversas.abrirCom(usuarioId);
      router.push(`/conversa/${conversa.id}`);
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  }

  async function desfazer(amizade: Amizade, nome: string) {
    const sim = await confirmar(
      `Desfazer amizade com ${nome}?`,
      'Voces deixam de ver as publicacoes um do outro e nao poderao trocar mensagens.',
      'Desfazer',
    );
    if (sim) executar(() => api.amizades.remover(amizade.id), 'Amizade desfeita.');
  }

  return (
    <View style={styles.bloco}>
      <Text style={styles.secundario}>
        {amizades.length} {amizades.length === 1 ? 'amigo' : 'amigos'}
      </Text>

      {aviso ? <Text style={styles.aviso}>{aviso}</Text> : null}
      {erro ? <Text style={styles.erro}>{erro}</Text> : null}

      {recebidas.length > 0 ? (
        <View style={styles.secao}>
          <Text style={styles.tituloSecao}>Solicitacoes recebidas</Text>
          {recebidas.map((s) => (
            <Linha key={s.id} pessoa={s.solicitante}>
              <BotaoLinha
                rotulo="Aceitar"
                destaque
                acessivel={`Aceitar ${s.solicitante?.name ?? 'solicitacao'}`}
                onPress={() => executar(() => api.amizades.aceitar(s.id), 'Solicitacao aceita.')}
              />
              <BotaoLinha
                rotulo="Recusar"
                acessivel={`Recusar ${s.solicitante?.name ?? 'solicitacao'}`}
                onPress={() => executar(() => api.amizades.recusar(s.id), 'Solicitacao recusada.')}
              />
            </Linha>
          ))}
        </View>
      ) : null}

      {enviadas.length > 0 ? (
        <View style={styles.secao}>
          <Text style={styles.tituloSecao}>Solicitacoes enviadas</Text>
          {enviadas.map((s) => (
            <Linha key={s.id} pessoa={s.destinatario}>
              <BotaoLinha
                rotulo="Cancelar"
                acessivel={`Cancelar solicitacao para ${s.destinatario?.name ?? 'usuario'}`}
                onPress={() => executar(() => api.amizades.remover(s.id), 'Solicitacao cancelada.')}
              />
            </Linha>
          ))}
        </View>
      ) : null}

      <View style={styles.secao}>
        <Text style={styles.tituloSecao}>Amigos</Text>
        {amizades.length === 0 ? <Text style={styles.secundario}>Nenhum amigo ainda.</Text> : null}
        {amizades.map((a) => {
          const amigo = api.amizades.amigoDe(a, usuario);
          return (
            <Linha key={a.id} pessoa={amigo}>
              {amigo ? (
                <BotaoLinha
                  rotulo="Mensagem"
                  destaque
                  acessivel={`Enviar mensagem para ${amigo.name}`}
                  onPress={() => conversar(amigo.id)}
                />
              ) : null}
              <BotaoLinha
                rotulo="Desfazer"
                perigo
                acessivel={`Desfazer amizade com ${amigo?.name ?? 'usuario'}`}
                onPress={() => desfazer(a, amigo?.name ?? 'este usuario')}
              />
            </Linha>
          );
        })}
      </View>

      <Pressable style={styles.botaoSair} onPress={onSair} accessibilityRole="button">
        <Text style={styles.textoSair}>Sair</Text>
      </Pressable>
    </View>
  );
}

// Pessoa numa lista de amizade: foto, nome e @ (abre o perfil), e as acoes a direita.
function Linha({ pessoa, children }: { pessoa?: UsuarioAmizade; children: ReactNode }) {
  const styles = useEstilos(criarEstilos);
  return (
    <View style={styles.item}>
      <Pressable
        style={styles.pessoa}
        onPress={() => pessoa?.identificador_publico && router.push(`/usuario/${pessoa.identificador_publico}`)}
        accessibilityRole="link"
        accessibilityLabel={`Ver perfil de ${pessoa?.name ?? 'usuario'}`}>
        <Avatar nome={pessoa?.name ?? '?'} url={pessoa?.avatar_url ?? null} tamanho={32} />
        <Text style={styles.itemTexto} numberOfLines={1}>
          {pessoa?.name} <Text style={styles.secundario}>@{pessoa?.identificador_publico}</Text>
        </Text>
      </Pressable>
      <View style={styles.acoes}>{children}</View>
    </View>
  );
}

function BotaoLinha({ rotulo, acessivel, destaque, perigo, onPress }: {
  rotulo: string;
  acessivel: string;
  destaque?: boolean;
  perigo?: boolean;
  onPress: () => void;
}) {
  const styles = useEstilos(criarEstilos);
  return (
    <Pressable
      style={destaque ? styles.botaoPrimario : styles.botaoContorno}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={acessivel}>
      <Text style={destaque ? styles.textoPrimario : perigo ? styles.textoPerigo : styles.textoContorno}>{rotulo}</Text>
    </Pressable>
  );
}

const criarEstilos = (cores: Cores) =>
  StyleSheet.create({
    bloco: { marginTop: 12, gap: 12 },
    secao: { gap: 8 },
    tituloSecao: { fontSize: 15, fontWeight: '700', color: cores.textoMarca },
    secundario: { fontSize: 13, color: cores.textoSecundario },
    item: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
    pessoa: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10 },
    itemTexto: { flexShrink: 1, fontSize: 14, color: cores.texto },
    acoes: { flexDirection: 'row', gap: 6 },
    aviso: { color: cores.destaque },
    erro: { color: cores.erro },
    botaoPrimario: {
      backgroundColor: cores.primaria,
      borderRadius: 10,
      paddingVertical: 7,
      paddingHorizontal: 14,
      alignItems: 'center',
    },
    textoPrimario: { color: cores.sobrePrimaria, fontWeight: '600' },
    botaoContorno: {
      borderWidth: 1,
      borderColor: cores.borda,
      borderRadius: 10,
      paddingVertical: 6,
      paddingHorizontal: 12,
      alignItems: 'center',
    },
    textoContorno: { color: cores.texto, fontWeight: '600' },
    textoPerigo: { color: cores.erro, fontWeight: '600' },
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
