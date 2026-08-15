/**
 * Tema antes da primeira pintura.
 *
 * A escolha do usuario mora no settings.json do lado nativo e so chega no
 * `bootstrap()`, ja com o splash na tela: aplicar o tema apenas la faria a
 * abertura piscar escura e virar clara no meio. Entao o ultimo tema conhecido
 * fica espelhado em localStorage (quem escreve e o store, em
 * `src/lib/store.tsx`) e e lido aqui, sincrono, antes do React montar.
 *
 * Sem espelho, na primeira execucao, vale o modo de aplicativo do Windows. E
 * o mesmo valor que o lado nativo usa como padrao (`settings.rs`,
 * `system_theme`), entao os dois comecam de acordo.
 *
 * Arquivo separado, e nao script inline, porque a CSP do app nao libera
 * 'unsafe-inline' para script.
 */
(function () {
  var saved = null;
  try {
    saved = localStorage.getItem("evo.theme");
  } catch (e) {
    // Storage bloqueado: cai no modo do sistema, como na primeira execucao.
  }
  var light = saved
    ? saved === "light"
    : window.matchMedia("(prefers-color-scheme: light)").matches;
  document.documentElement.dataset.theme = light ? "light" : "dark";
})();
