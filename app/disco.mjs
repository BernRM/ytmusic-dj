// Modo álbum: toca o disco inteiro na ordem e para no meio, para você virar do lado A para o B.
// Roda dentro da página do YT Music; o vinil (pear-dj.mjs) desenha a virada.
export function disco() {
  if (window.djDisco || location.host !== "music.youtube.com") return;
  const limpo = (s) => (s || "").toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/\s*[([].*?[)\]]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim() || (s || "").toLowerCase().trim();
  const mp = () => document.querySelector("#movie_player"), idAgora = () => mp()?.getVideoData?.()?.video_id || "";
  const segundos = (s) => String(s || "").split(":").reduce((a, x) => a * 60 + (+x || 0), 0);
  const juntar = (no, nome, saida = []) => {  // todos os pedaços com esse nome na resposta do YouTube
    if (Array.isArray(no)) no.forEach((x) => juntar(x, nome, saida));
    else if (no && typeof no === "object") for (const k in no) if (k === nome) saida.push(no[k]); else juntar(no[k], nome, saida);
    return saida;
  };
  const pedir = (rota, corpo) => document.querySelector("ytmusic-app").networkManager.fetch(rota, corpo);
  const colunas = (i) => i.flexColumns.map((c) => c.musicResponsiveListItemFlexColumnRenderer?.text?.runs || []);
  const idAlbum = (runs) => runs.find((r) => r.navigationEndpoint?.browseEndpoint?.browseId?.startsWith("MPREb_"));

  const procurar = async ({ artista, nome, faixa }) => {
    for (const q of new Set([faixa, nome].filter(Boolean))) {
      const itens = juntar(await pedir("/search", { query: `${artista} ${q}`, params: "EgWKAQIIAWoMEA4QChADEAQQCRAF" }), "musicResponsiveListItemRenderer");  // só músicas
      for (const i of itens) {
        const runs = colunas(i).flat(), a = idAlbum(runs);
        if (a && limpo(a.text) === limpo(nome) && runs.some((r) => limpo(r.text).includes(limpo(artista)))) return a.navigationEndpoint.browseEndpoint.browseId;
      }
    }
    return "";
  };
  const abrirAlbum = async (id) => {
    const r = await pedir("/browse", { browseId: id });
    const faixas = juntar(r, "musicShelfRenderer").flatMap((s) => s.contents || []).map((c) => c.musicResponsiveListItemRenderer).filter((m) => m?.playlistItemData?.videoId)
      .map((m) => ({ id: m.playlistItemData.videoId, nome: colunas(m)[0]?.[0]?.text || "", dur: segundos(m.fixedColumns?.[0]?.musicResponsiveListItemFixedColumnRenderer?.text?.runs?.[0]?.text) }));
    return { faixas, lista: JSON.stringify(r).match(/OLAK5uy_[\w-]+/)?.[0] || "" };
  };
  // onde o disco vira: o ponto entre duas faixas mais perto da metade do tempo; EP e single não viram
  const metade = (faixas) => {
    const total = faixas.reduce((n, f) => n + f.dur, 0);
    if (faixas.length < 4 || total < 600) return -1;
    let soma = 0, melhor = 1, dif = Infinity;
    faixas.forEach((f, i) => { if (i && Math.abs(soma - total / 2) < dif) { dif = Math.abs(soma - total / 2); melhor = i; } soma += f.dur; });
    return melhor;
  };

  let A = null, indo = false;  // o disco que está tocando
  const avisar = () => document.dispatchEvent(new Event("dj-lado"));
  const onde = () => { const id = idAgora(), t = limpo(navigator.mediaSession.metadata?.title); const i = A.faixas.findIndex((f) => f.id === id); return i >= 0 ? i : mp()?.getVideoData?.()?.list === A.lista ? A.faixas.findIndex((f) => limpo(f.nome) === t) : -1; };
  const conferir = () => {
    if (!A) return;
    if (mp()?.classList.contains("ad-showing")) { A.visto = Date.now(); return; }  // propaganda não é "foi ouvir outra coisa"
    const i = onde();
    if (i < 0) { if (Date.now() - A.visto > (A.i < 0 ? 20000 : 4000)) { clearTimeout(A.relogio); A = null; avisar(); } return; }  // foi ouvir outra coisa
    const antes = A.i; A.visto = Date.now(); A.i = i;
    const v = document.querySelector("video");
    if (v?.duration && v.currentTime > v.duration * .8) A.ouvidas.add(i);
    if (!A.contou && A.faixas.length > 3 && A.ouvidas.size === A.faixas.length) { A.contou = true; window.djPonte?.pedir("feito", "disco"); }  // ouviu o disco inteiro
    if (i < A.vira) A.virado = false;
    if (A.vira > 0 && i === A.vira && antes === i - 1 && !A.virado) {  // acabou o lado A
      A.virado = A.esperando = true; A.desde = Date.now(); mp().pauseVideo();
      // sem ninguém olhando para o disco, ele vira logo; senão, espera a sua mão
      A.prazo = Date.now() + (window.djVinil?.aVista() && document.hasFocus() ? 12000 : 2500);
      A.relogio = setTimeout(() => window.djVinil?.virar(), A.prazo - Date.now());
      avisar();
    } else if (i !== antes) { if (A.esperando) seguir(false); avisar(); }
  };
  const seguir = (toca = true) => { if (!A?.esperando) return; clearTimeout(A.relogio); A.esperando = false; if (toca) mp().playVideo(); avisar(); };
  document.addEventListener("playing", () => {
    if (A?.esperando && !mp().classList.contains("ad-showing")) { if (Date.now() - A.desde > 900) seguir(false); else mp().pauseVideo(); }  // você mesmo deu play: segue
    else conferir();
  }, true);
  setInterval(conferir, 500);

  window.djDisco = {
    metade,
    estado: () => (A && A.i >= 0 ? { nome: A.nome, lado: A.vira < 0 ? "" : A.i < A.vira || A.esperando ? "A" : "B", faixa: A.vira > 0 && A.i >= A.vira ? A.i - A.vira + 1 : A.i + 1,
      de: A.vira < 0 ? A.faixas.length : A.i < A.vira ? A.vira : A.faixas.length - A.vira, esperando: !!A.esperando, falta: A.esperando ? Math.max(0, Math.ceil((A.prazo - Date.now()) / 1000)) : 0 } : null),
    seguir,
    /** Sem argumento, toca o disco da música atual. */
    async tocar(d) {
      if (indo) return;
      indo = true; window.djAviso?.("Procurando o disco inteiro...");
      try {
        let id = "";
        if (!d) {
          const m = navigator.mediaSession.metadata, run = idAlbum(document.querySelector("ytmusic-player-bar")?.currentItem?.longBylineText?.runs || []);
          if (!m) return window.djAviso?.("Coloque uma música para tocar primeiro.");
          id = run?.navigationEndpoint.browseEndpoint.browseId || ""; d = { artista: m.artist.split(/, | e | & /)[0], nome: run?.text || m.album, faixa: m.title };
        }
        // a busca do DJ usa o mesmo caminho e às vezes troca as respostas: tenta mais uma vez
        for (let k = 0; !id && d.nome && k < 2; k++) id = await procurar(d);
        const { faixas, lista } = id ? await abrirAlbum(id) : { faixas: [] };
        if (faixas.length < 2 || !lista) return window.djAviso?.(faixas.length ? "Esse é um single, não tem outro lado para ouvir." : "Não achei o disco inteiro no YouTube Music.");
        await Promise.race([window.djPonte?.pedir("parar"), new Promise((ok) => setTimeout(ok, 3000))]);  // o DJ não pode enfiar outras músicas no meio
        clearTimeout(A?.relogio);
        A = { nome: d.nome, faixas, lista, vira: metade(faixas), i: -1, visto: Date.now(), virado: false, esperando: false, ouvidas: new Set() };
        document.querySelector("ytmusic-app").dispatchEvent(new CustomEvent("yt-navigate", { bubbles: true, composed: true, detail: { endpoint: { watchEndpoint: { videoId: faixas[0].id, playlistId: lista } } } }));
        window.djAviso?.(A.vira > 0 ? `${d.nome}: ${A.vira} faixas no lado A, ${faixas.length - A.vira} no lado B` : `${d.nome}: ${faixas.length} faixas`);
      } catch (e) { console.error("Disco:", e); window.djAviso?.("Não consegui abrir esse disco agora."); } finally { indo = false; }
    },
  };
}
