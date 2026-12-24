// Repetir um trecho: um clique marca o começo, outro marca o fim, o terceiro desliga. Roda dentro da página do YT Music.
export function trecho() {
  if (window.djTrecho || location.host !== "music.youtube.com") return;
  const mp = () => document.querySelector("#movie_player"), MIN = 2;  // segundos
  const el = (tag, classe, pai) => { const e = document.createElement(tag); e.className = classe; pai?.append(e); return e; };
  el("style", "", document.head).textContent = `
    #tr{position:absolute;inset:0;z-index:5;pointer-events:none;opacity:0;transition:opacity .2s}#tr.on{opacity:1}
    .tr-faixa{position:absolute;top:50%;height:12px;translate:0 -50%;border-radius:4px;background:color-mix(in srgb,var(--dj-cor,#1ed760) 34%,transparent)}
    .tr-alca{position:absolute;top:50%;width:18px;height:26px;margin:-13px 0 0 -9px;border:0;padding:0;background:none;cursor:ew-resize;touch-action:none}
    #tr.on .tr-alca{pointer-events:auto}.tr-alca[hidden]{display:none}
    .tr-alca::before{content:"";position:absolute;left:7px;top:3px;width:4px;height:20px;border-radius:4px;background:#fff;box-shadow:0 1px 4px #000a;transition:scale .15s}.tr-alca:hover::before{scale:1.25 1.1}
    .tr-alca:focus-visible{outline:2px solid #fff;border-radius:4px}
    .tr-alca::after{content:attr(data-hora);position:absolute;left:50%;bottom:30px;translate:-50% 4px;padding:4px 9px;border-radius:99px;background:#000d;color:#fff;font:650 12px "Segoe UI Variable Text","Segoe UI",sans-serif;font-variant-numeric:tabular-nums;opacity:0;pointer-events:none;transition:opacity .15s,translate .15s}
    .tr-alca:is(:hover,:focus-visible,.puxa)::after{opacity:1;translate:-50% 0}
    ytmusic-player-bar.tr-puxa #hover-time-info{visibility:hidden!important}
    #dj-trecho{border:0;background:none;color:#909090;width:40px;height:40px;padding:8px;border-radius:50%;cursor:pointer;flex:none;transition:color .15s}
    #dj-trecho:hover{color:#fff}#dj-trecho:is(.on,.meio){color:var(--dj-cor,#1ed760)}#dj-trecho svg{width:24px;height:24px;display:block}#dj-trecho:focus-visible{outline:2px solid #fff}
    #dj-trecho.meio svg{animation:tr-pisca 1s ease-in-out infinite alternate}@keyframes tr-pisca{to{opacity:.35}}
    @media(prefers-reduced-motion:reduce){#dj-trecho svg{animation:none!important}}`;

  let x = null;  // { id, a, b }: b é null enquanto falta marcar o fim
  const tr = el("div", ""), faixa = el("i", "tr-faixa", tr), alcas = ["a", "b"].map((k) => { const b = el("button", "tr-alca", tr); b.type = "button"; b.dataset.k = k; return b; });
  tr.id = "tr"; alcas[0].setAttribute("aria-label", "Começo do trecho"); alcas[1].setAttribute("aria-label", "Fim do trecho");
  const hora = (t) => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
  const dur = () => mp()?.getDuration?.() || 0, idDe = () => mp()?.getVideoData?.()?.video_id;
  const pintar = () => {
    const casa = document.querySelector("ytmusic-player-bar #progress-bar #sliderContainer"), d = dur(), b = document.querySelector("#dj-trecho");
    if (casa && tr.parentElement !== casa) casa.append(tr);
    tr.classList.toggle("on", !!x);
    if (x && d) {
      const fim = x.b ?? x.a;
      faixa.style.left = x.a / d * 100 + "%"; faixa.style.width = (fim - x.a) / d * 100 + "%";
      alcas.forEach((h) => { const t = x[h.dataset.k]; h.hidden = t === null; if (t !== null) { h.style.left = t / d * 100 + "%"; h.dataset.hora = hora(t); } });
    }
    if (!b) return;
    b.classList.toggle("on", x?.b != null); b.classList.toggle("meio", !!x && x.b === null); b.setAttribute("aria-pressed", x?.b != null);
    b.title = !x ? "Repetir um trecho: marcar o começo" : x.b === null ? "Marcar o fim do trecho" : "Parar de repetir";
  };
  const parar = () => { x = null; pintar(); };
  const clicar = () => {
    const t = mp()?.getCurrentTime?.() || 0, d = dur();
    if (!d || !idDe()) return window.djAviso?.("Toque uma música para marcar um trecho");
    if (!x) { x = { id: idDe(), a: Math.min(t, d - MIN), b: null }; window.djAviso?.("Começo marcado. Clique de novo no fim do trecho"); }
    else if (x.b === null) {
      if (t < x.a) x = { ...x, a: t, b: Math.max(x.a, t + MIN) };  // voltou a música: vale o pedaço entre os dois pontos
      else if (t - x.a < MIN) return window.djAviso?.("Espere um pouco mais para marcar o fim");
      else x.b = t;
      mp().seekTo(x.a, true); window.djAviso?.(`Repetindo de ${hora(x.a)} a ${hora(x.b)}. Puxe as pontas na barra para ajustar`);
    } else { parar(); return window.djAviso?.("Trecho desligado"); }
    pintar();
  };
  const por = (k, t) => { x[k] = k === "a" ? Math.max(0, Math.min(t, (x.b ?? dur()) - MIN)) : Math.min(dur(), Math.max(t, x.a + MIN)); pintar(); };
  let puxando = false;
  for (const h of alcas) {
    // a barra do YouTube não pode achar que você está mudando a música de lugar
    for (const n of ["mousedown", "click", "touchstart"]) h.addEventListener(n, (e) => e.stopPropagation());
    // pela janela inteira: o YouTube toma a captura do ponteiro para ele
    h.onpointerdown = (e) => {
      e.stopPropagation(); if (e.button || !x) return;
      puxando = true; h.classList.add("puxa"); const bar = tr.closest("ytmusic-player-bar"); bar?.classList.add("tr-puxa");
      const mover = (m) => { m.stopPropagation(); if (!x) return; const r = tr.getBoundingClientRect(); por(h.dataset.k, (m.clientX - r.left) / r.width * dur()); };
      const soltar = () => {
        removeEventListener("pointermove", mover, true); for (const n of ["pointerup", "pointercancel"]) removeEventListener(n, soltar, true);
        puxando = false; h.classList.remove("puxa"); bar?.classList.remove("tr-puxa");
        if (x?.b != null && h.dataset.k === "a") mp().seekTo(x.a, true);  // ouve logo como ficou
      };
      addEventListener("pointermove", mover, true); for (const n of ["pointerup", "pointercancel"]) addEventListener(n, soltar, true);
    };
    h.onkeydown = (e) => { const s = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!s || !x) return; e.preventDefault(); e.stopPropagation(); por(h.dataset.k, x[h.dataset.k] + s * .5); };
  }
  window.djTrecho = {
    botao(desenho) {
      const b = document.createElement("button"); b.id = "dj-trecho"; b.setAttribute("aria-label", "Repetir um trecho"); b.append(desenho);
      b.onclick = (e) => { e.stopPropagation(); clicar(); }; setTimeout(pintar); return b;
    },
    // chamado a cada 40 ms pela transição, que não troca de música enquanto um trecho repete
    passou(id, t) {
      if (!x) return false;
      if (id !== x.id) { parar(); return false; }
      if (x.b === null) return false;
      if (!puxando && (t >= x.b || t > dur() - .3)) mp().seekTo(x.a, true);
      return true;
    },
    estado: () => x,
  };
}
