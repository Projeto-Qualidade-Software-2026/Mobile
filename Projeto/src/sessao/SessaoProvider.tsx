import { createContext, use, useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';

import {
  aoNaoAutorizado,
  aoPerfilAtualizado,
  api,
  mensagemDeErro,
  type CredenciaisLogin,
  type DadosCadastro,
  type DadosPerfil,
  type Usuario,
} from '@/api';

interface Sessao {
  usuario: Usuario | null;
  carregando: boolean;
  // Mensagem quando havia token salvo mas nao deu para confirmar a sessao (rede, 5xx).
  falhaAoRestaurar: string | null;
  tentarRestaurar: () => void;
  entrar: (credenciais: CredenciaisLogin) => Promise<void>;
  cadastrar: (dados: DadosCadastro) => Promise<void>;
  atualizarPerfil: (dados: DadosPerfil) => Promise<void>;
  sair: () => Promise<void>;
}

const SessaoContexto = createContext<Sessao | null>(null);

export function useSessao(): Sessao {
  const sessao = use(SessaoContexto);
  if (!sessao) throw new Error('useSessao precisa estar dentro de <SessaoProvider>');
  return sessao;
}

export function SessaoProvider({ children }: PropsWithChildren) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [falhaAoRestaurar, setFalhaAoRestaurar] = useState<string | null>(null);
  const [tentativa, setTentativa] = useState(0);

  useEffect(() => {
    let ativo = true;
    api.auth.restaurarSessao().then(
      (restaurado) => {
        if (!ativo) return;
        setFalhaAoRestaurar(null);
        setUsuario(restaurado);
        setCarregando(false);
      },
      // Sem rede ou servidor fora: o token segue guardado. Nao manda para o login,
      // so mostra a falha e deixa tentar de novo.
      (erro) => {
        if (!ativo) return;
        setFalhaAoRestaurar(mensagemDeErro(erro));
        setCarregando(false);
      },
    );
    return () => {
      ativo = false;
    };
  }, [tentativa]);

  const tentarRestaurar = useCallback(() => {
    setCarregando(true);
    setTentativa((n) => n + 1);
  }, []);

  // 401 em qualquer rota protegida: o token ja foi apagado, basta derrubar a sessao.
  // Os guards de rota levam o usuario para o login.
  useEffect(() => aoNaoAutorizado(() => setUsuario(null)), []);

  // "Editar perfil" salvo: a foto nova vale no app todo (cabecalho, comentarios...).
  // Nome e @ ja chegam pelo atualizarPerfil (PUT /perfil do back).
  useEffect(
    () =>
      aoPerfilAtualizado((perfil) =>
        setUsuario((atual) =>
          atual && atual.identificador_publico === perfil.usuario
            ? { ...atual, nome: perfil.nome, avatar_url: perfil.avatar_url }
            : atual,
        ),
      ),
    [],
  );

  const entrar = useCallback(async (credenciais: CredenciaisLogin) => {
    setUsuario(await api.auth.entrar(credenciais));
  }, []);

  const cadastrar = useCallback(async (dados: DadosCadastro) => {
    setUsuario(await api.auth.cadastrar(dados));
  }, []);

  const atualizarPerfil = useCallback(async (dados: DadosPerfil) => {
    setUsuario(await api.usuarios.atualizarPerfil(dados));
  }, []);

  const sair = useCallback(async () => {
    await api.auth.sair();
    setFalhaAoRestaurar(null);
    setUsuario(null);
  }, []);

  const valor = useMemo(
    () => ({
      usuario,
      carregando,
      falhaAoRestaurar,
      tentarRestaurar,
      entrar,
      cadastrar,
      atualizarPerfil,
      sair,
    }),
    [usuario, carregando, falhaAoRestaurar, tentarRestaurar, entrar, cadastrar, atualizarPerfil, sair],
  );

  return <SessaoContexto value={valor}>{children}</SessaoContexto>;
}
