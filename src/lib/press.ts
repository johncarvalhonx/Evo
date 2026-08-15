/**
 * Origem do halo de toque.
 *
 * O efeito e todo CSS (`.tap::after`, em theme.css); daqui sai apenas onde o
 * dedo encostou, em % da caixa do botao, e o pedido de reinicio da animacao.
 * Um unico ouvinte na fase de captura atende todo `.tap` do app, inclusive os
 * que ainda vao ser montados, entao nenhum botao precisa lembrar de pedir o
 * efeito nem carregar estado proprio para isso.
 */

/** Liga o ouvinte. Devolve a funcao que o desliga, para o efeito do React. */
export function armPressFeedback(): () => void {
  if (typeof window === "undefined") return () => undefined;

  const onDown = (e: PointerEvent) => {
    // Botao direito e do meio nao acionam nada na interface: sem halo tambem.
    if (e.pointerType === "mouse" && e.button !== 0) return;

    const target = e.target as Element | null;
    const el = target?.closest?.(".tap") as HTMLElement | null;
    if (!el) return;

    // O palco vive dentro de um `zoom`, entao a caixa medida e as coordenadas
    // do ponteiro estao na mesma escala: a razao entre elas dispensa corrigir.
    const box = el.getBoundingClientRect();
    if (box.width === 0 || box.height === 0) return;

    el.style.setProperty("--evo-tap-x", `${((e.clientX - box.left) / box.width) * 100}%`);
    el.style.setProperty("--evo-tap-y", `${((e.clientY - box.top) / box.height) * 100}%`);

    // Reiniciar exige tirar o atributo, forcar o layout e recolocar: so
    // reescrever o valor mantem a animacao em curso e a segunda batida no
    // mesmo botao sairia sem halo.
    el.removeAttribute("data-press");
    void el.offsetWidth;
    el.setAttribute("data-press", "");
  };

  window.addEventListener("pointerdown", onDown, { capture: true, passive: true });
  return () => window.removeEventListener("pointerdown", onDown, { capture: true });
}
