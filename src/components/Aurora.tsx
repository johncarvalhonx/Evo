/**
 * Fundo animado comum a todas as telas: tres manchas de luz derivando bem
 * devagar atras do conteudo. Fica sobre o gradiente estatico de cada tela
 * (`.evo-bg`) e sob tudo o resto (barra de status, cartoes, dock).
 *
 * So translate e opacity sao animados (o blur e fixo): a mesma regra do
 * resto da coreografia, para o compositor mover a camada sem re-rasteriza-la
 * a cada quadro. Ver `.evo-aurora*` em theme.css.
 */
export function Aurora() {
  return (
    <div className="evo-aurora" aria-hidden>
      <div className="evo-aurora__blob evo-aurora__blob--a" />
      <div className="evo-aurora__blob evo-aurora__blob--b" />
      <div className="evo-aurora__blob evo-aurora__blob--c" />
    </div>
  );
}
