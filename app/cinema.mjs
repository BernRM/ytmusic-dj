// Tema Cinema: as cores da capa tomam a tela e as barras viram cápsulas de vidro. Roda dentro da página do YT Music.
// Leve de propósito: o desfoque é feito uma vez só, numa imagem minúscula, e o movimento fica todo com a placa de vídeo.
export function cinema() {
  if (window.djCinema || location.host !== "music.youtube.com") return;
  const A = window.djAjustes, raiz = document.documentElement;
  const cada = (onde, lista) => lista.split(",").map((x) => `${onde} ${x}`).join();  // seletor direto: com :is() o navegador testava a regra em todo elemento da página
  const el = (tag, id, pai) => { const e = document.createElement(tag); if (id) e.id = id; pai?.append(e); return e; };
  el("style", "", document.head).textContent = `
    #cine{position:fixed;inset:0;z-index:-1;overflow:hidden;background:#0b0b0d;pointer-events:none;contain:strict;display:none}
    html.cine #cine{display:block}
    .cine-par{position:absolute;inset:0;animation:cine-chega 1.6s both}@keyframes cine-chega{from{opacity:0}}
    .cine-par canvas{position:absolute;left:50%;top:50%;width:170vmax;height:170vmax;margin:-85vmax;animation:cine-roda 110s linear infinite;will-change:transform}
    .cine-par canvas+canvas{width:130vmax;height:130vmax;margin:-78vmax 0 0 -38vmax;opacity:.75;animation-duration:74s;animation-direction:reverse;-webkit-mask:radial-gradient(closest-side,#000 30%,#0000);mask:radial-gradient(closest-side,#000 30%,#0000)}
    @keyframes cine-roda{to{transform:rotate(1turn)}}
    #cine:not(.anda) canvas{animation-play-state:paused}
    #cine-luz{position:absolute;inset:0;opacity:0;will-change:opacity;background:radial-gradient(46vmax 46vmax at 40% 48%,color-mix(in srgb,var(--dj-cor,#888) 55%,transparent),transparent 72%)}
    #cine-veu{position:absolute;inset:0;background:linear-gradient(#0006,#0004 30%,#0007),linear-gradient(90deg,#0005,#0000 24% 60%,#0006)}

    ${cada("html.cine", "body,ytmusic-app,ytmusic-app-layout,ytmusic-nav-bar,#mini-guide-background,#guide-wrapper,ytmusic-player-page,ytmusic-player,.background-gradient,#player-bar-background,#ytmd-title-bar-main-panel")},html.cine tp-yt-app-drawer #contentContainer{background:transparent!important}
    ${cada("html.cine", "#nav-bar-divider,#background.ytmusic-browse-response")}{display:none!important}html.cine #cine:has(.cine-par)~* #casa-luz{display:none}
    html.cine #nav-bar-background{background:transparent!important}
    /* só quem rola por baixo do topo precisa de vidro ali; no player nada passa por trás */
    html.cine ytmusic-app-layout:not([player-page-open]) #nav-bar-background{backdrop-filter:blur(26px);-webkit-mask:linear-gradient(#000 72%,#0000);mask:linear-gradient(#000 72%,#0000)}
    html.cine ytmusic-search-box .search-box{background:#00000040!important;border:1px solid #ffffff24!important}html.cine ytmusic-search-box .search-box:hover{background:#00000059!important}
    html.cine :is(ytmusic-player-bar,ytmusic-miniplayer){box-sizing:border-box!important;left:20px!important;right:20px!important;bottom:14px!important;width:auto!important;height:68px!important;padding:0 10px!important;border-radius:34px!important;
      background:linear-gradient(#ffffff26,#ffffff12),color-mix(in srgb,var(--dj-cor,#888) 16%,#0f0f12f7)!important;box-shadow:inset 0 1px #ffffff40,inset 0 0 0 1px #ffffff1c,0 14px 40px #0006}
    html.cine ytmusic-miniplayer .ytMusicMiniPlayerProgressBarWrapper{left:34px!important;right:34px!important;width:auto!important}
    html.cine ytmusic-player-bar #progress-bar{left:34px!important;right:34px!important;width:auto!important}
    html.cine ytmusic-player-bar #progress-bar:has(.onda) #primaryProgress{background:transparent!important}
    ${cada("html.cine", "ytmusic-guide-entry-renderer[active] tp-yt-paper-item,.dj-item.on")}{background:#ffffff24!important}${cada("html.cine", "ytmusic-guide-entry-renderer tp-yt-paper-item:hover,.dj-item:hover")}{background:#ffffff1a!important}
    html.cine ytmusic-player-page #side-panel{box-sizing:border-box;padding:0 14px;border-radius:26px;background:#0000003d;box-shadow:inset 0 1px #ffffff2e,inset 0 0 0 1px #ffffff14;height:calc(100% - 26px)!important;overflow:hidden}
    ${cada("html.cine", "ytmusic-player-queue-item[selected],ytmusic-player-queue-item:hover,ytmusic-responsive-list-item-renderer:hover")}{background:#ffffff1f!important}
    html.cine ytmusic-player{border-radius:30px!important;overflow:hidden}
    /* DJ e Estante flutuam sobre as cores, sem a página de trás aparecendo pelas frestas */
    html.cine.dj-on :is(ytmusic-browse-response,ytmusic-search-page,ytmusic-player-page,ytmusic-player){opacity:0!important;pointer-events:none!important}html.cine .dj-quadro{background:transparent}
    @media(prefers-reduced-motion:reduce){.cine-par,.cine-par canvas{animation:none!important}#cine-luz{display:none}}`;

  const cine = el("div", "cine"), luz = el("div", "cine-luz", cine); el("div", "cine-veu", cine);
  const CALMO = matchMedia("(prefers-reduced-motion:reduce)");
  let capa = null, ligado = false, forca = 0, quadro = 0, antes = 0;

  const pintar = () => {
    if (!ligado || !capa) return;
    const par = document.createElement("div"); par.className = "cine-par";
    let escuro = 0;
    for (const vira of [1, -1]) {
      const c = el("canvas", "", par), x = c.getContext("2d"); c.width = c.height = 96;
      x.filter = "blur(9px) saturate(1.55) brightness(.92)"; x.translate(48, 48); x.scale(vira, 1);
      x.drawImage(capa, -70, -70, 140, 140);  // sobra em volta, para a borda não ficar escura
      if (!escuro) {  // capa clara demais atrapalha a leitura: escurece só o quanto precisa
        const d = x.getImageData(0, 0, 96, 96).data; let soma = 0;
        for (let i = 0; i < d.length; i += 4) soma += .2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2];
        escuro = 1 - Math.min(1, 105 / (soma / (d.length / 4) || 1));
      }
      x.filter = "none"; x.fillStyle = `rgb(0 0 0/${escuro})`; x.fillRect(-48, -48, 96, 96);
    }
    const velhos = [...cine.querySelectorAll(".cine-par")];
    luz.before(par); setTimeout(() => velhos.forEach((v) => v.remove()), 1700);
  };
  const tocando = () => document.querySelector("video")?.paused === false;
  // só se mexe com o player aberto, tocando e com a janela na frente: jogando, fica parado e não gasta nada
  const pode = () => ligado && !document.hidden && document.hasFocus() && tocando() && !!document.querySelector("ytmusic-player[player-page-open]") && !document.querySelector("#vt.on, .dj-abre.on");
  const pulsar = (agora) => {  // a luz atrás do disco acompanha o grave
    quadro = 0; if (!cine.classList.contains("anda") || CALMO.matches) return;
    quadro = requestAnimationFrame(pulsar);
    if (agora - antes < 32) return;
    antes = agora; forca += ((window.djForca?.() || 0) - forca) * .3; luz.style.opacity = (.25 + .6 * forca).toFixed(2);
  };
  const conferir = () => {
    const anda = pode(); if (cine.classList.contains("anda") === anda) return;
    cine.classList.toggle("anda", anda); if (anda && !quadro) quadro = requestAnimationFrame(pulsar);
  };
  const ajustar = () => {
    const quer = A.v.fundo === "cinema"; if (quer === ligado) return;
    ligado = quer; raiz.classList.toggle("cine", quer);
    if (quer) { if (!cine.isConnected) document.body.prepend(cine); pintar(); } else { cine.querySelectorAll(".cine-par").forEach((v) => v.remove()); cine.remove(); }
    conferir(); dispatchEvent(new Event("resize"));  // o YT Music mede a barra de baixo de novo
  };
  document.addEventListener("dj-capa", (e) => { capa = e.detail || capa; pintar(); });
  for (const n of ["play", "pause"]) document.addEventListener(n, conferir, true);
  for (const n of ["focus", "blur"]) addEventListener(n, conferir);
  document.addEventListener("visibilitychange", conferir);
  addEventListener("dj-ajuste", ajustar);
  setInterval(conferir, 500);
  window.djCinema = { ligado: () => ligado };
  ajustar();
}
