import {
  createContext,
  use,
  useCallback,
  useEffect,
  useMemo,
  useState,
  type PropsWithChildren,
} from 'react';
import { Appearance, Platform, useColorScheme } from 'react-native';

import { aplicarTemaNoNavegador } from '@/aparencia/temaNavegador';
import { aplicarFontes } from '@/aparencia/tipografia';
import { criarArmazenamento } from '@/lib/armazenamento';
import { coresClaras, coresEscuras, type Cores } from '@/tema';

// 'sistema' segue a configuracao do celular; as outras ignoram e fixam o tema.
export type Preferencia = 'sistema' | 'claro' | 'escuro';

const armazenamento = criarArmazenamento('aparencia.tema');

function ehPreferencia(valor: unknown): valor is Preferencia {
  return valor === 'sistema' || valor === 'claro' || valor === 'escuro';
}

interface Tema {
  cores: Cores;
  escuro: boolean;
  preferencia: Preferencia;
  // Troca para o oposto do que esta na tela e passa a ignorar o sistema.
  alternar: () => void;
  definirPreferencia: (preferencia: Preferencia) => void;
}

const TemaContexto = createContext<Tema | null>(null);

export function useTema(): Tema {
  const tema = use(TemaContexto);
  if (!tema) throw new Error('useTema precisa estar dentro de <TemaProvider>');
  return tema;
}

// Estilos que dependem das cores: o criador fica fora do componente e so roda
// de novo quando o tema muda.
// Tambem aplica as fontes do app (Inter/DM Sans) aos estilos de texto.
export function useEstilos<T>(criar: (cores: Cores) => T): T {
  const { cores } = useTema();
  return useMemo(() => aplicarFontes(criar(cores)), [criar, cores]);
}

export function TemaProvider({ children }: PropsWithChildren) {
  const doSistema = useColorScheme();
  const [preferencia, setPreferencia] = useState<Preferencia>('sistema');
  // A preferencia salva e lida antes de mostrar o app, para nao piscar o tema errado.
  const [pronto, setPronto] = useState(false);

  useEffect(() => {
    let ativo = true;
    armazenamento.ler().then(
      (salva) => {
        if (!ativo) return;
        if (ehPreferencia(salva)) setPreferencia(salva);
        setPronto(true);
      },
      () => {
        if (ativo) setPronto(true);
      },
    );
    return () => {
      ativo = false;
    };
  }, []);

  const definirPreferencia = useCallback((nova: Preferencia) => {
    setPreferencia(nova);
    armazenamento.gravar(nova).catch(() => {});
  }, []);

  const escuro = preferencia === 'sistema' ? doSistema === 'dark' : preferencia === 'escuro';

  const alternar = useCallback(() => {
    definirPreferencia(escuro ? 'claro' : 'escuro');
  }, [escuro, definirPreferencia]);

  // Partes nativas (teclado, sugestoes de preenchimento, cursor, placeholders sem cor
  // propria) seguem o tema do app, nao o do celular. 'unspecified' devolve ao sistema.
  useEffect(() => {
    if (Platform.OS === 'web') return;
    try {
      Appearance.setColorScheme(
        preferencia === 'sistema' ? 'unspecified' : escuro ? 'dark' : 'light',
      );
    } catch {}
  }, [preferencia, escuro]);

  // Na web, o mesmo para o que e do navegador (preenchimento automatico, rolagem).
  useEffect(() => {
    if (Platform.OS !== 'web') return;
    aplicarTemaNoNavegador(escuro ? coresEscuras : coresClaras, escuro);
  }, [escuro]);

  const valor = useMemo(
    () => ({
      cores: escuro ? coresEscuras : coresClaras,
      escuro,
      preferencia,
      alternar,
      definirPreferencia,
    }),
    [escuro, preferencia, alternar, definirPreferencia],
  );

  if (!pronto) return null;
  return <TemaContexto value={valor}>{children}</TemaContexto>;
}
