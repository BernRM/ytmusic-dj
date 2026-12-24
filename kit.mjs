// Kit de MVP: guarda 10 segundos de uma música neste PC e toca quando o CS2 avisa que você foi MVP.
// Roda dentro da página do YT Music. O som em si é feito pela transição (window.djSom).
export function kit() {
  if (window.djKit || location.host !== "music.youtube.com") return;
  const A = window.djAjustes, DUR = 10;
  const el = (tag, id, pai, texto) => { const e = document.createElement(tag); if (id) e.id = id; if (texto) e.textContent = texto; pai?.append(e); return e; };
  const mp = () => document.querySelector("#movie_player"), mm = (s) => Math.floor(s / 60) + ":" + String(Math.floor(s % 60)).padStart(2, "0");
  const zz = (ms) => new Promise((ok) => setTimeout(ok, ms));

  // ----- guardar -----
  const banco = (modo, f) => new Promise((ok, erro) => {
    const a = indexedDB.open("dj-kit", 1);
    a.onupgradeneeded = () => a.result.createObjectStore("kit");
    a.onerror = () => erro(a.error);
    a.onsuccess = () => {
      const t = a.result.transaction("kit", modo), r = f(t.objectStore("kit"));
      t.oncomplete = () => { a.result.close(); ok(r.result); }; t.onerror = t.onabort = () => { a.result.close(); erro(t.error); };
    };
  });
  let atual = null;
  const lido = banco("readonly", (s) => s.get("mvp")).then((k) => { atual = k || null; }).catch((e) => console.error("Kit:", e));
  const somDe = (k) => { const b = new AudioBuffer({ length: k.canais[0].length, numberOfChannels: k.canais.length, sampleRate: k.taxa }); k.canais.forEach((c, i) => b.copyToChannel(Float32Array.from(c, (x) => x / 32767), i)); return b; };

  // ----- pegar o trecho -----
  // o app já baixa a música adiantada; se esse pedaço ainda não veio, pula até ele com a música pausada e volta
  const capturar = async (de) => {
    let b = await djSom.trecho(de, DUR);
    if (b) return b;
    const p = mp(), id = p.getVideoData().video_id, onde = p.getCurrentTime(), tocava = document.querySelector("video")?.paused === false;
    p.pauseVideo(); p.seekTo(de, true);
    for (let i = 0; !b && i < 40 && p.getVideoData().video_id === id; i++) { await zz(250); b = await djSom.trecho(de, DUR); }
    if (p.getVideoData().video_id === id) { p.seekTo(onde, true); if (tocava) p.playVideo(); }
    return b;
  };

  // ----- janela -----
  el("style", "", document.head).textContent = `
    #kt{border:0;padding:26px 28px;border-radius:18px;width:min(520px,94vw);box-sizing:border-box;background:var(--dj-base,#181818);color:#fff;font:400 15px/1.45 "Segoe UI Variable Text","Segoe UI",sans-serif;box-shadow:0 30px 90px #000c;color-scheme:dark}
    #kt:focus{outline:none!important}#kt::backdrop{background:#000a}
    #kt h2{margin:0;font:700 22px/1.2 "Segoe UI Variable Display","Segoe UI",sans-serif}#kt p{margin:6px 0 0;color:#b9b9b9}
    #kt h3{margin:24px 0 10px;font-size:15px;font-weight:650}
    .kt-musica{display:flex;align-items:center;gap:14px;min-width:0}.kt-musica>div{flex:1;min-width:0}
    .kt-musica img{width:56px;height:56px;border-radius:6px;object-fit:cover;background:#333;flex:none}
    .kt-musica :is(b,span){display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.kt-musica b{font-weight:650}.kt-musica span{color:#b9b9b9;font-size:14px}
    #kt-de{width:100%;margin:16px 0 0;accent-color:var(--dj-cor,#1ed760);cursor:pointer}
    #kt button{font:inherit;font-weight:650;color:inherit;border:0;border-radius:99px;padding:10px 20px;background:#ffffff1f;cursor:pointer;flex:none}#kt button:hover{background:#ffffff33}#kt button:disabled{opacity:.5;cursor:default}
    #kt #kt-usar{background:var(--dj-cor,#1ed760);color:#111}#kt :focus-visible{outline:2px solid #fff;outline-offset:2px}
    .kt-acoes{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}
    #kt label{display:flex;align-items:center;justify-content:space-between;gap:16px;cursor:pointer;margin-top:14px}
    #kt-liga{appearance:none;flex:none;width:42px;height:24px;margin:0;border-radius:99px;background:#535353;position:relative;cursor:pointer;transition:background .2s}
    #kt-liga::after{content:"";position:absolute;left:3px;top:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:translate .2s}
    #kt-liga:checked{background:var(--dj-cor,#1ed760)}#kt-liga:checked::after{translate:18px 0;background:#111}
    #kt-fim{display:flex;justify-content:space-between;align-items:center;gap:16px;margin-top:24px}#kt-dica{margin:0!important;min-height:1.45em}`;
  const d = el("dialog", "kt", document.body); d.setAttribute("aria-labelledby", "kt-t");
  el("h2", "kt-t", d, "Kit de MVP"); el("p", "", d, "Quando você for MVP no CS2, a música pausa, este trecho toca e ela volta de onde parou.");
  const linha = (pai) => { const l = el("div", "", pai); l.className = "kt-musica"; const img = el("img", "", l), x = el("div", "", l); img.alt = ""; return { l, img, b: el("b", "", x), s: el("span", "", x) }; };
  const tem = el("div", "", d); el("h3", "", tem, "Seu kit"); const kt = linha(tem), ouvirKit = el("button", "", kt.l, "Ouvir"), tirar = el("button", "", kt.l, "Remover");
  const rot = el("label", "", tem, "Tocar quando eu for MVP"), liga = el("input", "kt-liga", rot); liga.type = "checkbox"; liga.setAttribute("role", "switch");
  const h3 = el("h3", "", d), nova = linha(d), de = el("input", "kt-de", d), rotulo = el("p", "", d), acoes = el("div", "", d); acoes.className = "kt-acoes";
  de.type = "range"; de.min = 0; de.step = 1; de.setAttribute("aria-label", "Onde o trecho começa");
  const usar = el("button", "kt-usar", acoes, "Usar no MVP"), ouvir = el("button", "", acoes, "Ouvir trecho");
  const fim = el("div", "kt-fim", d), dica = el("p", "kt-dica", fim), sair = el("button", "", fim, "Fechar"); dica.setAttribute("role", "status");
  let id = "", ocupado = false;
  const pintar = () => {
    tem.hidden = !atual; if (atual) { kt.img.src = atual.capa; kt.b.textContent = atual.titulo; kt.s.textContent = `${atual.artista}, a partir de ${mm(atual.de)}`; }
    liga.checked = A.v.kit; h3.textContent = atual ? "Trocar pela que está tocando" : "Usar a que está tocando";
    const m = navigator.mediaSession.metadata, t = mp()?.getDuration?.() || 0, pode = !!m?.title && t > DUR + 2;
    nova.l.style.display = de.style.display = m?.title ? "" : "none";
    if (m?.title) { nova.img.src = m.artwork?.at(-1)?.src || ""; nova.b.textContent = m.title; nova.s.textContent = m.artist || ""; }
    rotulo.textContent = pode ? `De ${mm(+de.value)} até ${mm(+de.value + DUR)}. Arraste até o refrão.` : m?.title ? "Essa música é curta demais." : "Coloque uma música para tocar e volte aqui.";
    for (const b of [usar, ouvir, ouvirKit, tirar]) b.disabled = ocupado; if (!pode) usar.disabled = ouvir.disabled = true;
  };
  const conferir = () => {  // a música pode trocar com a janela aberta
    if (!d.open) return; const p = mp(), novo = p?.getVideoData?.()?.video_id || "", t = p?.getDuration?.() || 0;
    if (novo === id || !t || ocupado) return; id = novo; de.max = Math.max(0, Math.floor(t - DUR - 1)); de.value = Math.floor(p.getCurrentTime()); pintar();
  };
  const fazer = (f) => async () => {
    if (ocupado) return; ocupado = true; dica.textContent = "Preparando o trecho..."; pintar();
    try { dica.textContent = await f() || ""; } catch (e) { console.error("Kit:", e); dica.textContent = "Não deu certo agora. Tente de novo."; }
    ocupado = false; pintar();
  };
  const pegar = async () => { const b = await capturar(+de.value); if (!b) dica.textContent = ""; return b; };
  const NADA = "Não consegui pegar esse trecho. Deixe a música tocar um pouco e tente de novo.";
  de.oninput = pintar; liga.onchange = () => A.mudar({ kit: liga.checked }); sair.onclick = () => d.close();
  d.addEventListener("click", (e) => { if (e.target === d) d.close(); }); d.addEventListener("keydown", (e) => e.stopPropagation());
  ouvir.onclick = fazer(async () => { const b = await pegar(); if (!b) return NADA; dica.textContent = "Tocando o trecho..."; await djSom.vinheta(b, djSom.nivel()); });
  ouvirKit.onclick = fazer(async () => { dica.textContent = "Tocando seu kit..."; await djSom.vinheta(somDe(atual), atual.ganho); });
  tirar.onclick = fazer(async () => { await banco("readwrite", (s) => s.delete("mvp")); atual = null; return "Kit removido."; });
  usar.onclick = fazer(async () => {
    const m = navigator.mediaSession.metadata, k = { titulo: m.title, artista: m.artist || "", capa: m.artwork?.at(-1)?.src || "", de: +de.value, ganho: djSom.nivel() }, b = await pegar();
    if (!b) return NADA;
    k.taxa = b.sampleRate; k.canais = Array.from({ length: b.numberOfChannels }, (_, i) => Int16Array.from(b.getChannelData(i), (x) => Math.max(-1, Math.min(1, x)) * 32767));
    await banco("readwrite", (s) => s.put(k, "mvp")); atual = k; A.mudar({ kit: true }); return "Pronto. É só ser MVP.";
  });
  setInterval(conferir, 500);
  window.djKit = {
    abrir: async () => { await lido; id = ""; dica.textContent = ""; if (!d.open) d.showModal(); conferir(); pintar(); },
    // só toca se você estava ouvindo música; com ela pausada ou no mudo, fica quieto
    tocar: async () => { await lido; const v = document.querySelector("video"); if (!atual || !A.v.kit || !v || v.paused || v.muted || ocupado) return false; return djSom.vinheta(somDe(atual), atual.ganho); },
  };
}
