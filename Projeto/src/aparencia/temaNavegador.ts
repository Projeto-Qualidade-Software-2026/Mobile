import type { Cores } from '@/tema';

const ID_ESTILO = 'tpost-tema';

// So na web. O navegador tem cores proprias que o React Native nao alcanca:
// - color-scheme: barras de rolagem e controles nativos seguem o tema do app;
// - preenchimento automatico (e-mail/senha salvos): o Chrome forca texto preto e fundo
//   claro no campo; aqui ele passa a usar as cores do tema.
export function aplicarTemaNoNavegador(cores: Cores, escuro: boolean): void {
  if (typeof document === 'undefined') return;
  document.documentElement.style.colorScheme = escuro ? 'dark' : 'light';

  let estilo = document.getElementById(ID_ESTILO) as HTMLStyleElement | null;
  if (!estilo) {
    estilo = document.createElement('style');
    estilo.id = ID_ESTILO;
    document.head.appendChild(estilo);
  }
  estilo.textContent = `
    input:-webkit-autofill,
    input:-webkit-autofill:hover,
    input:-webkit-autofill:focus,
    textarea:-webkit-autofill {
      -webkit-text-fill-color: ${cores.texto} !important;
      caret-color: ${cores.texto};
      -webkit-box-shadow: 0 0 0 1000px ${cores.fundoComentario} inset !important;
      transition: background-color 9999s ease-out 0s;
    }
  `;
}
