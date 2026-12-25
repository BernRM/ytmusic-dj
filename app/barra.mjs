// A barra de baixo do YouTube tem duas versões: a antiga (ytmusic-player-bar) e a nova (ytmusic-miniplayer), que o YouTube
// vai ligando aos poucos. O resto do app pergunta aqui onde está cada peça. Roda dentro da página, antes dos outros.
export function barra() {
  if (window.djBarra || location.host !== "music.youtube.com") return;
  const NOVA = "ytmusic-miniplayer", q = (s) => document.querySelector(s), nova = () => q(NOVA);
  // [antiga, nova]
  const ONDE = {
    tocar: ["ytmusic-player-bar #play-pause-button", ".ytmusicPlayerControlsPlayPauseButton button"],
    proxima: ["ytmusic-player-bar .next-button", ".ytmusicPlayerControlsNextButton button"],
    anterior: ["ytmusic-player-bar .previous-button", ".ytmusicPlayerControlsPreviousButton button"],
    trilho: ["ytmusic-player-bar #progress-bar #sliderContainer", ".ytMusicMiniPlayerProgressBarWrapper"],
    direita: ["ytmusic-player-bar .right-controls-buttons", ".ytMusicMiniPlayerRightSection"],
  };
  const mp = () => q("#movie_player"), loja = () => q("#queue")?.queue?.store?.store;
  const el = (nome) => (nova() ? q(NOVA + " " + ONDE[nome][1]) : q(ONDE[nome][0]));
  const inteira = () => nova() || q("ytmusic-player-bar");
  window.djBarra = {
    el, inteira, sel: (nome) => ONDE[nome][0] + "," + NOVA + " " + ONDE[nome][1],
    clicar: (nome) => el(nome)?.click(),
    topo: () => { const b = inteira()?.getBoundingClientRect(); return b?.height && b.top < innerHeight ? b.top : innerHeight; },  // onde a barra começa
    repeteUma: () => { const b = q("ytmusic-player-bar"); return [loja()?.getState().queue?.repeatMode, b?.getAttribute("repeat-mode"), b?.repeatMode].includes("ONE"); },
    /** Dados da música atual como o YouTube guarda, com os links do artista e do disco. */
    item: () => (nova() ? q("ytmusic-player-queue-item[selected]")?.data : q("ytmusic-player-bar")?.currentItem),
    /** De 0 a 1 na barra nova; null na antiga, que avisa sozinha pelo estilo. */
    andou: () => {
      const i = nova() && q(NOVA + " .ytMusicMiniPlayerProgressBar"); if (!i) return null;
      const d = mp()?.getDuration?.() || 0;
      return i.matches(":active") ? i.value / (i.max || 1) : d ? Math.min(1, mp().getCurrentTime() / d) : 0;
    },
  };

  const estilo = document.createElement("style"); (document.head || document.documentElement).append(estilo);
  estilo.textContent = `
    ${NOVA}{background:var(--dj-fundo,#000)!important}
    ${NOVA} .ytMusicMiniPlayerProgressBar{background:linear-gradient(90deg,#0000 var(--andou,0%),#ffffff33 var(--andou,0%)) center/100% 3px no-repeat!important;
      position:absolute!important;left:0;top:50%;height:16px!important;margin:-8px 0 0!important}  /* área de clique maior que o traço */
    ${NOVA} .ytMusicMiniPlayerProgressBar::-webkit-slider-thumb{background:var(--dj-cor,#1ed760)!important;margin-top:0!important}
    ${NOVA} .ytMusicMiniPlayerProgressBarWrapper{z-index:3}
    ${NOVA} .ytMusicMiniPlayerRightSection:has(.ytMusicMiniPlayerVolumeWrapper:hover){position:relative;z-index:4}  /* o volume abre por cima do traço */
    ${NOVA} .ytmusicPlayerControlsPlayPauseButton button{background:var(--dj-cor,#fff)!important;color:#000!important;transition:background-color .8s,scale .15s}
    ${NOVA} .ytmusicPlayerControlsPlayPauseButton button:hover{scale:1.05}
    ${NOVA} .ytmusicTrackInfoThumbnail{border-radius:4px}
    #dj-seta{border:0;background:none;color:#fff;width:40px;height:40px;padding:8px;border-radius:50%;cursor:pointer;flex:none}#dj-seta:focus-visible{outline:2px solid #fff}
    #dj-seta svg{display:block;width:24px;height:24px;fill:currentColor;transition:rotate .3s var(--dj-curva,ease)}ytmusic-app-layout[player-page-open] #dj-seta svg{rotate:180deg}
    .dj-duble{display:none!important}`;

  // O Pear acha a barra antiga pelo nome para pular música, mudar o volume e ler a curtida. Na nova, um dublê invisível
  // atende no lugar dela. É criado como SVG para o YouTube não montar uma barra antiga de verdade dentro dele.
  const duble = (tag, at, faz) => {
    const e = document.createElementNS("http://www.w3.org/2000/svg", tag);
    for (const k in at) e.setAttribute(k, at[k]);
    e.classList.add("dj-duble"); return Object.assign(e, faz);
  };
  const gostei = (t) => q(`${NOVA} ${t}-button-view-model button`);
  const curtida = () => (gostei("like")?.getAttribute("aria-pressed") === "true" ? "LIKE" : gostei("dislike")?.getAttribute("aria-pressed") === "true" ? "DISLIKE" : "INDIFFERENT");
  let like = null;
  const dublar = () => {
    const volume = (v) => { mp()?.setVolume(v); loja()?.dispatch({ type: "SET_VOLUME", payload: v }); };
    const bar = duble("ytmusic-player-bar", {}, {
      updateVolume: volume, getState: () => loja().getState(),
      onVolumeClick: () => (mp().isMuted() ? mp().unMute() : mp().mute()),
      onRepeatButtonClick: () => q(NOVA + " .ytmusicPlayerControlsRepeatButton button")?.click(),
    });
    Object.defineProperty(bar, "queue", { get: () => q("#queue")?.queue });
    like = duble("g", { id: "like-button-renderer", "like-status": curtida() }, {
      updateLikeStatus: (t) => (t === "INDIFFERENT" ? gostei(curtida().toLowerCase()) : curtida() !== t && gostei(t.toLowerCase()))?.click?.(),
    });
    bar.append(like, ...["next", "previous"].map((n) => duble("yt-icon-button", { class: n + "-button ytmusic-player-bar" }, { click: () => window.djBarra.clicar(n === "next" ? "proxima" : "anterior") })));
    document.body.append(bar);
    // girar a rodinha em cima da barra muda o volume (plugin do Pear)
    nova().addEventListener("wheel", (e) => { if (!bar.dispatchEvent(new WheelEvent("wheel", e))) e.preventDefault(); }, { passive: false });
  };
  const seta = () => {  // a barra nova não tem a seta de abrir e fechar o player
    const b = document.createElement("button"), s = document.createElementNS("http://www.w3.org/2000/svg", "svg"), p = document.createElementNS("http://www.w3.org/2000/svg", "path");
    b.id = "dj-seta"; b.className = "toggle-player-page-button"; b.title = "Abrir ou fechar o player"; b.setAttribute("aria-label", b.title);
    s.setAttribute("viewBox", "0 0 24 24"); p.setAttribute("d", "M18 15H6l6-7z"); s.append(p); b.append(s);
    b.onclick = (e) => { e.stopPropagation(); nova().click(); }; return b;
  };
  const cuidar = () => {
    if (!nova()) return;
    if (!like) dublar();
    const c = curtida(), d = el("direita"); if (like.getAttribute("like-status") !== c) like.setAttribute("like-status", c);
    if (d && !q("#dj-seta")) d.append(seta());
  };
  // cedo e seguido até a barra aparecer, porque o Pear procura por ela logo que a página abre
  const espera = setInterval(() => { if (inteira()) { clearInterval(espera); cuidar(); setInterval(cuidar, 500); } }, 50);
}
