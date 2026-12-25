// Todo movimento do app num lugar só: mesma curva, mesmos tempos. Roda dentro da página do YT Music.
// O YouTube sobe a página do player vazia e só depois mostra a capa. Aqui o navegador fotografa o antes e o depois,
// e a placa de vídeo faz um movimento só: a miniatura vira o toca-discos.
export function suave() {
  if (window.djSuave || location.host !== "music.youtube.com") return;
  const raiz = document.documentElement, CALMO = matchMedia("(prefers-reduced-motion:reduce)");
  const J = "dialog:is(#ct,#kt,#nv)";
  const estilo = document.createElement("style"); document.head.append(estilo);
  estilo.textContent = `
    :root{--dj-curva:cubic-bezier(.2,0,0,1)}
    /* o player já chega no lugar; quem mostra a chegada somos nós */
    ytmusic-app-layout>ytmusic-player-page{transition-duration:.01s!important}
    ytmusic-player-page[player-page-open] #player.ytmusic-player-page{animation:none!important}
    ytmusic-player-page:not([player-page-open]) #player.ytmusic-player-page{animation-duration:.3s!important}
    ytmusic-app-layout>#content{transition:opacity .22s,visibility .22s}ytmusic-app-layout[player-page-open]>#content{opacity:0;visibility:hidden!important}
    ytmusic-player-page.dj-chega{animation:dj-chega .36s var(--dj-curva)}
    @keyframes dj-chega{from{opacity:0;translate:0 28px}}@keyframes dj-vai{to{opacity:0;translate:0 20px}}@keyframes dj-surge{from{opacity:0}}

    html[data-suave] :is(ytmusic-app-layout>#content,.dj-quadro,#ap){transition:none!important}html[data-suave] #player.ytmusic-player-page{animation:none!important}
    html[data-suave=player] ytmusic-player{view-transition-name:dj-toca}html[data-suave=player] ytmusic-player-page[player-page-open] #side-panel{view-transition-name:dj-fila}html[data-suave=player] :is(ytmusic-player-bar:not(.dj-duble),ytmusic-miniplayer){view-transition-name:dj-barra}
    ::view-transition{pointer-events:none}
    ::view-transition-group(*){animation-duration:.4s;animation-timing-function:var(--dj-curva)}
    ::view-transition-old(*),::view-transition-new(*){animation-duration:.26s;animation-timing-function:ease}
    ::view-transition-group(dj-toca){border-radius:14px;overflow:clip}::view-transition-old(dj-toca),::view-transition-new(dj-toca){width:100%;height:100%;object-fit:cover}
    ::view-transition-new(dj-fila):only-child{animation:dj-chega .4s var(--dj-curva) both}::view-transition-old(dj-fila):only-child{animation:dj-vai .2s ease both}

    /* janelas e telas nossas: entram e saem do mesmo jeito */
    ${J},${J}::backdrop{opacity:0;transition:opacity .2s ease,scale .28s var(--dj-curva),display .28s allow-discrete,overlay .28s allow-discrete}${J}{scale:.97}
    ${J}[open],${J}[open]::backdrop{opacity:1;scale:1}
    #ap{opacity:0;translate:16px 0;transition:opacity .2s ease,translate .28s var(--dj-curva),display .28s allow-discrete}#ap.on{opacity:1;translate:0 0}
    .dj-quadro{display:none;opacity:0;transition:opacity .22s ease,display .22s allow-discrete}.dj-quadro.on{display:block;opacity:1}.dj-quadro.on.abrindo{opacity:0}
    #vt{opacity:0;transition:opacity .26s ease,display .26s allow-discrete}#vt.on{opacity:1}
    @starting-style{${J}[open]{opacity:0;scale:.97}${J}[open]::backdrop,.dj-quadro.on,#vt.on{opacity:0}#ap.on{opacity:0;translate:16px 0}}
    .dj-item,.vn-b,#dj-mini,#dj-radio,#ap button,#ap .cartao,${J} button{transition:background-color .15s,color .15s,opacity .15s,box-shadow .15s}
    @media(prefers-reduced-motion:reduce){${J},${J}::backdrop,#ap,.dj-quadro,#vt,ytmusic-app-layout>#content,ytmusic-player-page.dj-chega{transition:none!important;animation:none!important}}`;

  const pagina = () => document.querySelector("ytmusic-player-page"), aberto = () => !!pagina()?.hasAttribute("player-page-open");
  const pode = () => document.startViewTransition && !CALMO.matches && !document.hidden;
  let vez = 0, dentro = false, estava = null;
  // faz a mudança e mostra a passagem entre o antes e o depois
  window.djSuave = (mudar, tipo = "tudo") => {
    if (dentro || !pode()) return mudar();
    const minha = ++vez; raiz.dataset.suave = tipo;
    const t = document.startViewTransition(async () => {
      dentro = true; estava = null;
      try { mudar(); } finally { dentro = false; }
      // o YouTube abre o player um instante depois do clique
      if (estava !== null) for (let i = 0; i < 60 && aberto() === estava; i++) await new Promise((ok) => setTimeout(ok, 8));
      window.djVinil?.pintar();
    });
    t.ready.catch(() => {}); t.updateCallbackDone.catch(() => {});
    t.finished.catch(() => {}).then(() => { if (vez === minha) delete raiz.dataset.suave; });
  };
  addEventListener("click", (e) => {
    // a seta, o botão da miniatura e o vazio da barra de baixo; os outros botões da barra seguem normais
    const b = e.target.closest?.(".toggle-player-page-button, .player-maximize-button, .player-minimize-button")
      || (e.target.closest?.("ytmusic-player-bar, ytmusic-miniplayer") && !e.target.closest("button, a, input, .ytMusicMiniPlayerProgressBarWrapper, .ytMusicMiniPlayerVolumePopup, yt-icon-button, tp-yt-paper-icon-button, yt-button-shape, tp-yt-paper-slider, #progress-bar, ytmusic-like-button-renderer, ytmusic-menu-renderer, [role=button], [role=slider]") ? e.target : null);
    if (!b) return;
    if (dentro) { estava = aberto(); return; }
    if (!pode()) return;
    e.stopImmediatePropagation(); e.preventDefault(); window.djSuave(() => b.click(), "player");
  }, true);

  // quando o player abre por outro caminho, como ao tocar uma música
  const olhar = () => {
    const p = pagina(); if (!p) return setTimeout(olhar, 500);
    p.addEventListener("animationend", (e) => { if (e.target === p) p.classList.remove("dj-chega"); });
    new MutationObserver(() => {
      window.djVinil?.pintar();
      p.classList.toggle("dj-chega", aberto() && !raiz.dataset.suave && !document.hidden);
    }).observe(p, { attributeFilter: ["player-page-open"] });
  };
  olhar();
}
