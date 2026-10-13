import { createContext, use, useCallback, useEffect, useMemo, useState, type PropsWithChildren } from 'react';

import {
  aoNaoAutorizado,
  api,
  type CredenciaisLogin,
  type DadosCadastro,
  type DadosPerfil,
  type Usuario,
} from '@/api';

interface Sessao {
  usuario: Usuario | null;
  carregando: boolean;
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

  useEffect(() => {
    let ativo = true;
    api.auth.restaurarSessao().then((restaurado) => {
      if (!ativo) return;
      setUsuario(restaurado);
      setCarregando(false);
    });
    return () => {
      ativo = false;
    };
  }, []);

  // 401 em qualquer rota protegida: o token ja foi apagado, basta derrubar a sessao.
  // Os guards de rota levam o usuario para o login.
  useEffect(() => aoNaoAutorizado(() => setUsuario(null)), []);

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
    setUsuario(null);
  }, []);

  const valor = useMemo(
    () => ({ usuario, carregando, entrar, cadastrar, atualizarPerfil, sair }),
    [usuario, carregando, entrar, cadastrar, atualizarPerfil, sair],
  );

  return <SessaoContexto value={valor}>{children}</SessaoContexto>;
}
