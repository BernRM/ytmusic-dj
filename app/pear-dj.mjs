// Carregado pelo YT Music (Pear Desktop): liga o motor do DJ e põe o painel dentro do app.
import { app } from "electron";
import { spawn } from "node:child_process";
import { readFile, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { ajustes, aparencia } from "./aparencia.mjs";
import { cartao } from "./cartao.mjs";
import { cinema } from "./cinema.mjs";
import { disco } from "./disco.mjs";
import { inicio } from "./inicio.mjs";
import { kit } from "./kit.mjs";
import { prepararMini } from "./mini.mjs";
import { novidade } from "./novidade.mjs";
import { suave } from "./suave.mjs";
import { trecho } from "./trecho.mjs";

const pasta = path.dirname(fileURLToPath(import.meta.url));
const marca = path.join(process.env.APPDATA, "YTMusic DJ", "painel.url");

export default async function ({ window: janela }) {
  prepararMini(janela);
  await rm(marca, { force: true });
  spawn(path.join(pasta, "../.venv/Scripts/pythonw.exe"), [path.join(pasta, "painel.py"), "--embutido", String(process.pid)],
    { cwd: pasta, stdio: "ignore", windowsHide: true }).on("error", (e) => console.error("DJ:", e));

  // pelo mainFrame, porque webContents.executeJavaScript espera a página terminar de carregar
  const rodar = async (f, ...a) => janela.webContents.mainFrame.executeJavaScript(`(${f})(${a.map((x) => JSON.stringify(x)).join()})`).catch((e) => console.error(`DJ (${f.name}):`, e));
  const cedo = () => { rodar(ajustes); rodar(mistura); };  // cedo, para já pegar o áudio da primeira música
  const colocar = async () => {
    cedo(); rodar(ponte); rodar(disco); rodar(cinema); rodar(vinil); rodar(aparencia); rodar(cartao); rodar(kit); rodar(novidade); rodar(trecho); rodar(menu); rodar(inicio); rodar(suave);
    for (let i = 0; i < 60; i++) {
      const url = await readFile(marca, "utf8").catch(() => "");
      if (url) { rodar((u) => window.djMenu?.ligar(u), url + "&app=1"); return atender(url); }
      await new Promise((r) => setTimeout(r, 500));
    }
  };
  // A página não fala direto com o motor: ela deixa o pedido na ponte e este processo leva, só se for um destes.
  let turno = 0;
  const atender = async (url) => {
    const eu = ++turno, { origin, searchParams } = new URL(url), h = { "X-Chave": searchParams.get("k") };
    ouvirMvp(origin, h, () => eu === turno && !janela.isDestroyed());
    while (eu === turno && !janela.isDestroyed()) {
      const p = await rodar(() => window.djPonte?.proximo());
      if (!p) return;  // a página recarregou
      let r = null;
      try {
        const ler = async (rota) => (await fetch(origin + rota, { headers: h, signal: AbortSignal.timeout(5000) })).json();
        if (["resumo", "partida"].includes(p.cmd)) r = await ler("/" + p.cmd);
        else if (p.cmd === "reiniciar") { if ((await ler("/resumo")).atualizacao.estado === "pronto") { setTimeout(() => app.exit(0), 4000); app.quit(); } }  // o instalador espera fechar
        else if (["radio", "parar", "procurar", "atualizar"].includes(p.cmd) || (p.cmd === "clima" && p.arg === "agora") || (p.cmd === "feito" && ["disco", "virada"].includes(p.arg))) r = (await fetch(origin + "/cmd", { method: "POST", headers: h, body: JSON.stringify({ cmd: p.cmd, arg: p.arg }), signal: AbortSignal.timeout(5000) })).ok;
      } catch (e) { console.error("DJ (ponte):", e.name); }
      rodar((id, x) => window.djPonte.responder(id, x), p.id, r);
    }
  };
  // O motor segura a resposta até sair um MVP, então o aviso chega na hora e sem ficar perguntando.
  const ouvirMvp = async (origin, h, vale) => {
    for (let n = -1; vale();) {
      try {
        const r = await (await fetch(`${origin}/mvp?n=${n < 0 ? 1e9 : n}`, { headers: h, signal: AbortSignal.timeout(40000) })).json();
        if (n >= 0 && r > n && vale()) rodar(() => { window.djKit?.tocar(); });
        n = r;
      } catch { await new Promise((ok) => setTimeout(ok, 3000)); }
    }
  };
  janela.webContents.on("dom-ready", cedo); cedo();
  janela.webContents.on("did-finish-load", colocar);
  if (!janela.webContents.isLoading()) colocar();
}

// Fila de pedidos da página para o motor. Roda dentro da página.
function ponte() {
  if (window.djPonte || location.host !== "music.youtube.com") return;
  const fila = [], esperando = new Map(); let acorda = null, n = 0;
  window.djPonte = {
    pedir: (cmd, arg = "") => new Promise((ok) => {
      const id = ++n; esperando.set(id, ok); fila.push({ id, cmd, arg }); acorda?.();
      setTimeout(() => window.djPonte.responder(id, null), 20000);  // motor desligado
    }),
    async proximo() { if (!fila.length) await new Promise((ok) => { acorda = ok; }); acorda = null; return fila.shift(); },
    responder(id, r) { esperando.get(id)?.(r); esperando.delete(id); },
  };
}

// Itens DJ e Aparência no menu lateral, e o botão do mini player. Roda dentro da página do YT Music.
function menu() {
  if (window.djMenu || location.host !== "music.youtube.com") return;
  const quadros = {};  // uma página por item: DJ, Estante e Retrospectiva
  let quadro = null, aberto = "", url = "", aba = "";
  const endereco = (nome) => (nome === "dj" ? url : url.replace("/?", `/${nome}?`));
  const vestirQuadro = (q) => {  // manda as cores do tema para dentro
    const c = getComputedStyle(document.documentElement), p = (n, d) => c.getPropertyValue(n).trim() || d;
    if (url) q.contentWindow?.postMessage({ fundo: djAjustes.v.fundo === "cinema" && q !== quadros.retro ? "transparent" : p("--dj-fundo", "#000"), base: p("--dj-base", "#121212"), alto: p("--dj-alto", "#1f1f1f"), cor: p("--dj-cor", "#1ed760"), aba, uso: { disco: djAjustes.v.disco.id, adesivos: djAjustes.v.adesivos.map((x) => x.id) } }, new URL(url).origin);
  };
  const vestirTodos = () => Object.values(quadros).forEach(vestirQuadro);
  addEventListener("dj-ajuste", () => setTimeout(vestirTodos)); document.addEventListener("dj-capa", vestirTodos);
  window.djMenu = { ligar(u) { url = u; setTimeout(conferir, 9000); for (const n in quadros) quadros[n].src = endereco(n); },
    conquistas() { aba = "conquistas"; abrir("estante"); vestirQuadro(quadro); setTimeout(() => { aba = ""; }, 4000); } };  // se a página ainda está abrindo, ela recebe a aba ao carregar
  const estilo = document.createElement("style");
  estilo.textContent = `
    .dj-item{display:flex;align-items:center;gap:20px;width:100%;height:48px;margin:0;padding:0 16px;border:0;border-radius:6px;background:none;color:#fff;font:500 16px "Segoe UI Variable Text","Segoe UI",sans-serif;cursor:pointer;text-align:left}
    .dj-item:hover{background:var(--dj-alto,#1f1f1f)}.dj-item.on{background:var(--dj-topo,#232323);color:var(--dj-cor,#1ed760)}
    .dj-item:focus-visible{outline:2px solid #fff}
    .dj-item svg{width:24px;height:24px;flex:none}
    .dj-item.mini{flex-direction:column;justify-content:center;gap:5px;height:64px;padding:0;font-size:10px}
    html.dj-on ytmusic-guide-entry-renderer[active] tp-yt-paper-item{background:none!important}
    #dj-mini:hover{color:#fff}#dj-mini.on{color:var(--dj-cor,#1ed760)}#dj-mini svg{width:24px;height:24px;display:block}#dj-mini:focus-visible{outline:2px solid #fff}
    #dj-mini,#dj-radio{border:0;background:none;color:#909090;width:40px;height:40px;padding:8px;border-radius:50%;cursor:pointer;flex:none}
    #dj-radio:hover{color:#fff}#dj-radio.on{color:var(--dj-cor,#1ed760)}#dj-radio svg{width:24px;height:24px;display:block}#dj-radio:focus-visible{outline:2px solid #fff}
    #dj-radio.busca svg{animation:dj-pisca 1s ease-in-out infinite alternate}@keyframes dj-pisca{to{opacity:.3}}
    #dj-aviso{position:fixed;left:24px;z-index:5;display:flex;align-items:center;gap:14px;max-width:420px;padding:12px 20px 12px 12px;border-radius:99px;background:var(--dj-topo,#282828);color:#fff;font:600 15px/1.35 "Segoe UI Variable Text","Segoe UI",sans-serif;box-shadow:0 12px 40px #000a;translate:0 24px;opacity:0;visibility:hidden;transition:translate .35s cubic-bezier(.2,.8,.3,1),opacity .35s,visibility .35s}
    #dj-aviso.on{translate:0 0;opacity:1;visibility:visible}
    #dj-aviso button{flex:none;border:0;border-radius:99px;padding:8px 16px;background:var(--dj-cor,#1ed760);color:#111;font:inherit;cursor:pointer}#dj-aviso button:focus-visible{outline:2px solid #fff;outline-offset:2px}#dj-aviso button[hidden]{display:none}
    .dj-nova{color:var(--dj-cor,#1ed760)}
    #dj-aviso i{flex:none;width:36px;height:36px;border-radius:50%;background:radial-gradient(circle,#ddd 0 6%,var(--dj-cor,#1ed760) 7% 36%,#0b0b0b 37% 50%,#2a2a2a 51% 54%,#0b0b0b 55% 66%,#2a2a2a 67% 70%,#0b0b0b 71%)}#dj-aviso.marco.on i{animation:vn-gira 2.4s linear infinite}
    @media(prefers-reduced-motion:reduce){#dj-aviso,#dj-aviso i,#dj-radio svg{transition:none!important;animation:none!important}}
    .dj-quadro{position:fixed;border:0;background:var(--dj-fundo,#000);z-index:3;color-scheme:dark}`;
  document.head.append(estilo);

  addEventListener("message", (e) => { if (url && e.origin === new URL(url).origin && e.data) receber(e.data); });
  const receber = (x) => {  // botões no painel do DJ e na estante
    if (x === "kit") window.djKit?.abrir(); else if (x === "placar") window.djCartao?.abrir("jogo");
    else if (x.premio) usar(x.premio);
    else if (typeof x.disco?.nome === "string") { abrir(""); window.djDisco?.tocar({ artista: String(x.disco.artista), nome: x.disco.nome, faixa: String(x.disco.faixa) }); }
  };
  const usar = ({ tipo, id, css, img }) => {  // liga ou desliga um prêmio
    const { disco, adesivos } = djAjustes.v;
    if (tipo === "cor") djAjustes.mudar({ disco: disco.id === id ? {} : { id: String(id), css: String(css) } });
    else if (adesivos.some((x) => x.id === id)) djAjustes.mudar({ adesivos: adesivos.filter((x) => x.id !== id) });
    else djAjustes.mudar({ adesivos: [...adesivos, { id: String(id), img: String(img) }].slice(-3) });  // cabem 3: o mais antigo sai
  };
  const medir = () => {
    if (!aberto) return;
    const r = (s) => document.querySelector(s)?.getBoundingClientRect();
    const barra = r("ytmusic-player-bar"), topo = r("ytmusic-nav-bar");
    const lado = [...document.querySelectorAll(".dj-item")].map((b) => b.getBoundingClientRect()).find((x) => x.width && x.left >= 0);
    const x = lado ? lado.right + 8 : 0, y = topo?.bottom ?? 64;
    const fim = barra?.height && barra.top < innerHeight ? barra.top : innerHeight;
    Object.assign(quadro.style, { left: x + "px", top: y + "px", width: innerWidth - x + "px", height: fim - y + "px" });
  };
  const abrir = (v) => {
    aberto = v;
    quadro?.classList.remove("on");
    // a retrospectiva é uma história com relógio: sai da memória ao fechar e começa do início ao abrir
    if (v !== "retro") { const r = quadros.retro; if (r) setTimeout(() => r.remove(), 300); delete quadros.retro; }
    quadro = quadros[v] || null;
    if (v && !quadro) {
      quadro = quadros[v] = document.createElement("iframe");
      quadro.className = "dj-quadro abrindo"; quadro.title = { retro: "Retrospectiva", estante: "Estante" }[v] || "DJ"; if (url) quadro.src = endereco(v);
      const eu = quadro; eu.onload = () => { vestirQuadro(eu); eu.classList.remove("abrindo"); };  // só aparece depois de pronto
      quadro.allow = "local-network-access; loopback-network";
      document.body.append(quadro);
    }
    quadro?.classList.add("on");
    document.querySelectorAll(".dj-abre").forEach((b) => b.classList.toggle("on", b.dataset.abre === v));
    document.documentElement.classList.toggle("dj-on", !!v);
    medir();
  };
  const desenho = (d) => {
    const ns = "http://www.w3.org/2000/svg", s = document.createElementNS(ns, "svg"), p = document.createElementNS(ns, "path");
    s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("aria-hidden", "true");
    for (const [k, v] of Object.entries({ d, fill: "none", stroke: "currentColor", "stroke-width": 2, "stroke-linecap": "round", "stroke-linejoin": "round" })) p.setAttribute(k, v);
    s.append(p); return s;
  };
  const botao = (mini, nome, d, classe, ligado, f, abre = "") => {
    const b = document.createElement("button");
    b.className = "dj-item " + classe + (mini ? " mini" : "") + (ligado ? " on" : "");
    b.dataset.abre = abre; b.append(desenho(d), nome); b.onclick = (e) => { e.stopPropagation(); f(); };
    return b;
  };
  const botaoMini = () => {
    const b = document.createElement("button");
    b.id = "dj-mini"; b.title = "Mini player"; b.setAttribute("aria-label", "Mini player");
    b.append(desenho("M21 11V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h5M14 14h7v6h-7z"));
    b.onclick = (e) => { e.stopPropagation(); djAjustes.mudar({ mini: !djAjustes.v.mini }); };
    return b;
  };
  // ----- rádio da música e avisos -----
  const aviso = document.createElement("div"), avisoTexto = document.createElement("span"), avisoBotao = document.createElement("button");
  aviso.id = "dj-aviso"; aviso.setAttribute("role", "status"); aviso.append(document.createElement("i"), avisoTexto, avisoBotao); document.body.append(aviso);
  let some = 0;
  const avisar = window.djAviso = (texto, marco = false, acao = null) => {  // acao: [nome, função]
    const b = document.querySelector("ytmusic-player-bar")?.getBoundingClientRect();
    aviso.style.bottom = innerHeight - (b?.height && b.top < innerHeight ? b.top : innerHeight) + 20 + "px";
    avisoTexto.textContent = texto; aviso.classList.toggle("marco", marco); aviso.classList.add("on");
    avisoBotao.hidden = !acao; avisoBotao.textContent = acao?.[0] || ""; avisoBotao.onclick = (e) => { e.stopPropagation(); aviso.classList.remove("on"); acao?.[1](); };
    clearTimeout(some); some = setTimeout(() => aviso.classList.remove("on"), acao ? 14000 : marco ? 9000 : 5000);
  };
  let naRadio = false, buscando = false, marcoVisto = null, partidaVista = null, nova = "", contou = false;
  const pintarRadio = () => {
    const b = document.querySelector("#dj-radio"); if (!b) return;
    b.classList.toggle("on", naRadio || buscando); b.classList.toggle("busca", buscando); b.setAttribute("aria-pressed", naRadio);
    b.title = buscando ? "Procurando parecidas..." : naRadio ? "Desligar a rádio" : "Rádio desta música";
  };
  const conferir = async () => {
    const r = await djPonte.pedir("resumo"); if (!r) return null;
    if (!buscando) naRadio = r.dj && r.clima === "radio";
    if (marcoVisto === null) marcoVisto = r.marco.n;  // recarregar a página não repete o aviso
    if (r.marco.n > marcoVisto) { marcoVisto = r.marco.n; avisar(r.marco.texto, true); }
    partidaVista ??= r.partida.n;
    // quantas conquistas você já viu fica guardado, então nenhuma passa sem aviso; no meio do jogo, espera você voltar
    const vistas = +localStorage.getItem("dj-conquistas") || 0, novas = r.conquistas?.slice(vistas) || [];
    if (r.conquistas && r.conquistas.length < vistas) localStorage.setItem("dj-conquistas", r.conquistas.length);
    if (novas.length && document.hasFocus()) {
      localStorage.setItem("dj-conquistas", r.conquistas.length); setTimeout(conferir, 15000);
      avisar(novas.length === 1 ? `Conquista: ${novas[0]}. Você ganhou um prêmio.` : vistas ? `${novas.length} conquistas novas: ${novas.join(", ")}` : `Você já tem ${novas.length} conquistas, e cada uma dá um prêmio`, true, ["Ver", () => window.djMenu.conquistas()]);
      nova = r.atualizacao.nova; pintarRadio(); return r;  // um aviso de cada vez
    }
    if (r.partida.n > partidaVista && document.hasFocus()) { partidaVista = r.partida.n; avisar(r.partida.texto, true, ["Ver cartão", () => window.djCartao?.abrir("jogo")]); }  // espera você sair do jogo para mostrar
    if (r.atualizacao.feito && !contou) { contou = true; avisar(r.atualizacao.feito, true); }
    nova = r.atualizacao.nova; pintarRadio(); return r;
  };
  const botaoRadio = () => {
    const b = document.createElement("button"); b.id = "dj-radio"; b.setAttribute("aria-label", "Rádio desta música");
    b.append(desenho("M12 12h.01M8.5 15.5a5 5 0 0 1 0-7M15.5 8.5a5 5 0 0 1 0 7M5.6 18.4a9 9 0 0 1 0-12.8M18.4 5.6a9 9 0 0 1 0 12.8"));
    b.onclick = async (e) => {
      e.stopPropagation(); if (buscando) return;
      if (naRadio) { naRadio = false; await djPonte.pedir("parar"); pintarRadio(); return avisar("Rádio desligada"); }
      buscando = true; pintarRadio();
      let r = await djPonte.pedir("radio") ? {} : null;
      for (let i = 0; r && i < 60; i++) {  // espera a fila ficar pronta
        await new Promise((ok) => setTimeout(ok, 1500)); r = await conferir();
        if (r && !r.ocupado && (r.erro || r.clima === "radio")) break;
      }
      buscando = false; naRadio = r?.clima === "radio" && !r.erro; pintarRadio();
      avisar(naRadio ? "Rádio ligada: as próximas são na linha dessa" : r?.erro || "O DJ ainda está ligando. Tente de novo em alguns segundos.");
    };
    return b;
  };
  // o marco é conferido aos 20 s de música, então basta olhar um pouco depois
  let olhar = []; document.addEventListener("dj-capa", () => { olhar.forEach(clearTimeout); olhar = [3000, 24000, 40000].map((t) => setTimeout(conferir, t)); });
  addEventListener("focus", () => setTimeout(conferir, 600));
  const marcar = () => { const b = document.querySelector("#dj-mini"); b?.classList.toggle("on", djAjustes.v.mini); b?.setAttribute("aria-pressed", djAjustes.v.mini); };
  addEventListener("dj-ajuste", marcar);
  // O YT Music redesenha o menu às vezes; recoloca os itens se eles sumirem.
  setInterval(() => requestIdleCallback(() => {
    for (const [sel, mini] of [["#guide-renderer", false], ["#mini-guide-renderer", true]]) {
      const itens = document.querySelector(sel + " ytmusic-guide-section-renderer #items");
      if (itens && !itens.querySelector(".dj-item")) itens.append(
        botao(mini, "DJ", "M4 10v4M8 6v12M12 9v6M16 4v16M20 10v4", "dj-abre", aberto === "dj", () => abrir(aberto === "dj" ? "" : "dj"), "dj"),
        botao(mini, "Estante", "M4 4v16M8 4v16M12 4v16M15.5 5l4.5 14.6", "dj-abre", aberto === "estante", () => abrir(aberto === "estante" ? "" : "estante"), "estante"),
        botao(mini, mini ? "Retrô" : "Retrospectiva", "M4 20V11M9.3 20V4M14.6 20v-6M20 20V8", "dj-abre", aberto === "retro", () => abrir(aberto === "retro" ? "" : "retro"), "retro"),
        botao(mini, "Aparência", "M4 7h9M19 7h1M4 17h1M11 17h9M16 4.5v5M8 14.5v5", "ap-item", window.djAparencia?.aberta(), () => { abrir(""); window.djAparencia?.alternar(); }));
    }
    for (const it of document.querySelectorAll(".ap-item")) {  // só aparece quando há versão nova
      const b = it.parentElement.querySelector(".dj-nova");
      if (nova && !b) it.after(botao(it.classList.contains("mini"), "Atualizar", "M12 4v11M7 11l5 5 5-5M5 20h14", "dj-nova", false, () => window.djNovidade?.abrir())); else if (!nova) b?.remove();
    }
    const direita = document.querySelector("ytmusic-player-bar .right-controls-buttons");
    if (direita && !direita.querySelector("#dj-mini")) { direita.prepend(botaoRadio(), window.djTrecho.botao(desenho("M4 8V6h11l-3-3M20 16v2H9l3 3M7 9v6M17 9v6M10 12h4")), botaoMini()); marcar(); pintarRadio(); }
    medir();
  }, { timeout: 500 }), 500);
  addEventListener("resize", medir);
  // Clicar em qualquer outro lugar da navegação volta para o YT Music.
  document.addEventListener("click", (e) => {
    if (aberto && e.target.closest?.("ytmusic-guide-entry-renderer, ytmusic-nav-bar a, ytmusic-search-box, .toggle-player-page-button, ytmusic-player-bar .thumbnail-image-wrapper, ytmusic-player-bar .content-info-wrapper")) abrir("");
  }, true);
}

// Troca a capa grande por um toca-discos. Também roda dentro da página.
function vinil() {
  if (window.__vinil || location.host !== "music.youtube.com") return;
  window.__vinil = true;
  const el = (tag, id, pai) => { const e = document.createElement(tag); if (id) e.id = id; pai?.append(e); return e; };
  const NS = "http://www.w3.org/2000/svg";
  const svg = (tag, at, pai) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); pai?.append(e); return e; };
  el("style", "", document.head).textContent = `
    #song-image:has(> #vn){position:relative}
    #vn{position:absolute;inset:0 0 auto;z-index:1;display:grid;place-items:center;overflow:hidden;pointer-events:none;
      background:var(--luz),var(--base);--luz:radial-gradient(circle at 30% 12%,#ffffff14,transparent 60%)}
    #vn[data-estilo=fosco]{--base:linear-gradient(160deg,#242424,#131313)}
    #vn[data-estilo=madeira]{--base:radial-gradient(circle,transparent 55%,#0008),repeating-linear-gradient(91deg,#0000 0 9px,#0002 9px 11px,#0000 11px 23px,#ffffff08 23px 24px),linear-gradient(#6b4228,#4b2b19 60%,#3a2013)}
    #vn[data-estilo=claro]{--base:linear-gradient(160deg,#f4f2ee,#d3d0ca)}
    #vn[data-estilo=capa]{--base:#222}
    #vn-cor{position:absolute;inset:-25%;background:center/cover;filter:blur(60px) saturate(1.3) brightness(.7);display:none}
    #vn[data-estilo=capa] #vn-cor{display:block}
    #vn[data-estilo=vidro]{background:linear-gradient(150deg,#ffffff2b,#ffffff0d 45%,#ffffff17);box-shadow:inset 0 1px #ffffff4d,inset 0 0 0 1px #ffffff1f;border-radius:30px}
    .com-vinil>:not(#vn){visibility:hidden}  /* a capa de baixo sobrava quando a janela é baixa */
    #vn-mesa{position:relative;aspect-ratio:1}
    #vn-prato,#vn-disco,#vn-brilho,#vn-selo{position:absolute;border-radius:50%}
    #vn-prato{left:3%;top:8%;width:84%;height:84%;background:conic-gradient(#8a8a8a,#3c3c3c,#a5a5a5,#444,#8f8f8f,#3a3a3a,#a0a0a0,#484848,#8a8a8a);box-shadow:0 14px 34px #000a,0 2px 4px #000}
    #vn-prato::before{content:"";position:absolute;inset:1.6%;border-radius:50%;background:radial-gradient(circle,#d8d8d8 0 1.1%,#0000 1.2%),repeating-radial-gradient(circle,#1d1d1d 0 6px,#262626 6px 12px)}
    #vn-disco{inset:1.6%;background:repeating-radial-gradient(circle,#0c0c0c 0 1.5px,#1b1b1b 1.5px 3px);animation:vn-gira var(--giro,8s) linear infinite}
    #vn-disco::before{content:"";position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle,transparent 0 45%,#0a0a0a 45% 45.8%,transparent 45.8% 57%,#0a0a0a 57% 57.7%,transparent 57.7% 69.3%,#080808 69.3%)}
    #vn[data-cor] #vn-disco{background:repeating-radial-gradient(circle,#0004 0 1.5px,#0000 1.5px 3px),var(--vinil)}
    #vn[data-cor] #vn-disco::before{background:radial-gradient(circle,transparent 0 45%,#0005 45% 45.8%,transparent 45.8% 57%,#0005 57% 57.7%,transparent 57.7% 69.3%,#0005 69.3%)}
    .vn-adesivo{position:absolute;width:14%;height:14%;filter:drop-shadow(0 1px 1.5px #0009);rotate:var(--g);pointer-events:none}
    .vn-adesivo:nth-of-type(1){right:1.5%;bottom:2.5%;--g:11deg}.vn-adesivo:nth-of-type(2){right:.5%;bottom:17.5%;--g:-13deg}.vn-adesivo:nth-of-type(3){left:1.5%;bottom:2.5%;--g:-8deg}
    #vn:has(.vn-adesivo:nth-of-type(3):not([hidden])) #vn-album{bottom:18%}
    #vn-selo{inset:32%;background:#333 center/cover;box-shadow:0 0 0 3px #0a0a0a,inset 0 0 0 1px #fff3}
    #vn-selo::after{content:"";position:absolute;inset:47%;border-radius:50%;background:#d8d8d8;box-shadow:0 0 0 1px #0009,0 1px 3px #000}
    #vn-brilho{inset:1.6%;background:conic-gradient(from 20deg,transparent 0 6%,#ffffff24 11%,transparent 17% 50%,#ffffff1c 60%,transparent 67%);-webkit-mask:radial-gradient(circle,transparent 26%,#000 26.5%);mask:radial-gradient(circle,transparent 26%,#000 26.5%)}
    #vn-braco{position:absolute;inset:0;width:100%;height:100%;overflow:visible;filter:drop-shadow(.4px 1.4px 1px #000a)}
    #vn-gira-braco{transform-origin:88px 16px;transition:transform 1.1s cubic-bezier(.4,0,.2,1)}
    #vn.parado #vn-disco{animation-play-state:paused}
    #vn-disco.sai{animation:vn-gira var(--giro,8s) linear infinite,vn-sai 1.2s .45s both}
    #vn-disco.entra{animation:vn-gira var(--giro,8s) linear infinite,vn-entra 1.3s 1.25s backwards}
    #vn.troca #vn-disco{animation-play-state:running}
    #vn-brilho{transition:opacity .35s}#vn.troca #vn-brilho{opacity:0}
    @keyframes vn-sai{0%{translate:0 0;scale:1;filter:drop-shadow(0 0 0 #0000)}30%{translate:0 0;scale:1.07;filter:drop-shadow(0 18px 16px #000a);animation-timing-function:cubic-bezier(.5,0,.8,.4)}to{translate:-135% -6%;scale:1.07;filter:drop-shadow(0 18px 16px #000a)}}
    @keyframes vn-entra{0%{translate:135% -6%;scale:1.07;filter:drop-shadow(0 18px 16px #000a);animation-timing-function:cubic-bezier(.2,.6,.3,1)}70%{translate:0 0;scale:1.07;filter:drop-shadow(0 18px 16px #000a);animation-timing-function:ease-in}to{translate:0 0;scale:1;filter:drop-shadow(0 0 0 #0000)}}
    #vn-vira{position:absolute;inset:0}
    #vn-lado{position:absolute;inset:0;display:none;place-content:center;justify-items:center;border-radius:50%;background:var(--dj-cor,#1ed760);color:#111;font-family:"Segoe UI Variable Display","Segoe UI",sans-serif;text-align:center;container-type:size}
    #vn-lado b{font-size:30cqw;line-height:1;font-weight:800;translate:0 -32%}#vn-lado span{max-width:72cqw;font-size:8.5cqw;font-weight:650;line-height:1.15;translate:0 60%;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
    #vn.lado-b #vn-lado{display:grid}
    #vn-album{position:absolute;left:12px;bottom:56px;max-width:calc(100% - 24px);box-sizing:border-box;padding:7px 14px;border-radius:99px;background:#000b;color:#fff;font:600 13px "Segoe UI Variable Text","Segoe UI",sans-serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}#vn-album:empty{display:none}
    #vn.espera #vn-vira{animation:vn-convida 2.2s ease-in-out infinite}@keyframes vn-convida{0%,55%,100%{transform:perspective(1400px) rotateY(0) scale(1.03)}75%{transform:perspective(1400px) rotateY(-24deg) scale(1.05)}}
    #vn.espera #vn-brilho,#vn.vira #vn-brilho{opacity:0}
    [data-vn-mao=disco],[data-vn-mao=disco] *{cursor:grab!important}[data-vn-mao=braco],[data-vn-mao=braco] *{cursor:pointer!important}[data-vn-mao=segura],[data-vn-mao=segura] *{cursor:grabbing!important}
    #vn.mao #vn-gira-braco{transition:none}
    #vn-tempo{position:absolute;left:45%;top:50%;translate:-50% -50%;padding:6px 14px;border-radius:99px;background:#000c;color:#fff;font:650 16px "Segoe UI Variable Text","Segoe UI",sans-serif;font-variant-numeric:tabular-nums;opacity:0;transition:opacity .15s}#vn.mao #vn-tempo{opacity:1}
    @keyframes vn-gira{to{transform:rotate(1turn)}}
    #vn-botoes{position:absolute;right:12px;bottom:12px;z-index:3;display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end;max-width:calc(100% - 24px);opacity:0;transition:opacity .15s}
    ytmusic-player:hover #vn-botoes,#vn-botoes:focus-within,#vn-botoes.espera{opacity:1}
    .vn-virar{background:var(--dj-cor,#1ed760)!important;color:#111!important}
    .vn-b{border:0;border-radius:99px;padding:8px 14px;background:#000b;color:#fff;font:600 13px "Segoe UI Variable Text","Segoe UI",sans-serif;cursor:pointer}
    .vn-b:hover{background:#000}.vn-b:focus-visible,#vt button:focus-visible{outline:2px solid #fff;outline-offset:2px}

    #vt{position:fixed;inset:0;z-index:99999;display:none;background:#000;color:#fff;font-family:"Segoe UI Variable Display","Segoe UI",sans-serif;overflow:hidden}
    #vt{grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center;gap:5vw;padding:5vh 5vw 11vh}#vt.on{display:grid}
    #vt.sem-letra{grid-template-columns:auto minmax(0,30vw);justify-content:center}
    #vt-fundo{position:absolute;inset:-15%;background:center/cover;filter:blur(90px) saturate(1.3) brightness(.38);transition:background-image 1.2s}
    #vt-disco{position:relative;justify-self:end;width:min(76vh,42vw);aspect-ratio:1}
    #vt #vn{inset:0;border-radius:18px;box-shadow:0 30px 80px #000a}
    #vt-info{position:relative;min-width:0;height:76vh;display:flex;flex-direction:column}
    #vt.sem-letra #vt-info{justify-content:center}
    #vt-titulo{font-size:clamp(26px,3vw,50px);font-weight:750;line-height:1.12;letter-spacing:-.02em;text-wrap:balance;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
    #vt-artista{font-size:clamp(16px,1.35vw,23px);color:#ffffffb0;margin-top:8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    #vt-letra{flex:1;min-height:0;margin-top:3vh;overflow-y:auto;scrollbar-width:none;-webkit-mask:linear-gradient(transparent,#000 14%,#000 80%,transparent);mask:linear-gradient(transparent,#000 14%,#000 80%,transparent)}
    #vt-letra::-webkit-scrollbar{display:none}
    #vt.sem-letra #vt-letra{display:none}
    #vt-letra::before,#vt-letra::after{content:"";display:block;height:28vh}
    #vt-letra button{display:block;width:100%;border:0;background:none;text-align:left;cursor:pointer;color:#ffffff59;font-family:inherit;font-weight:650;font-size:clamp(20px,1.9vw,34px);line-height:1.3;padding:.32em 6% .32em 0;transition:color .35s,filter .45s,scale .45s var(--dj-curva,ease);transform-origin:0 50%}
    #vt-letra button.agora{color:#fff}#vt-letra button:hover{color:#ffffffb0}
    /* karaokê: a frase de agora em foco, as vizinhas quase, o resto ao fundo */
    #vt-letra:not(.solta) button{filter:blur(1.8px)}#vt-letra:not(.solta) button.perto{filter:blur(.6px)}#vt-letra:not(.solta):hover button,#vt-letra:not(.solta) button:is(.agora,:focus-visible){filter:none}#vt-letra button.agora{scale:1.05}
    #vt-letra .agora span{--k:-8%;color:#0000;background:linear-gradient(90deg,#fff calc(var(--k) - 8%),#ffffff52 calc(var(--k) + 8%));-webkit-background-clip:text;background-clip:text}
    #vt-letra.solta button{color:#ffffffc0;cursor:default;font-size:clamp(17px,1.4vw,25px);font-weight:500}
    #vt-barra{position:absolute;left:5vw;right:5vw;bottom:3.2vh;display:flex;align-items:center;gap:14px;transition:opacity .4s}
    #vt.quieto{cursor:none}#vt.quieto #vt-barra{opacity:0}
    #vt-barra .vn-b{background:#ffffff1f}#vt-barra .vn-b:hover{background:#ffffff38}
    #vt-trilho{position:relative;flex:1;height:24px;display:flex;align-items:center;--p:0%}
    #vt-trilho::before{content:"";position:absolute;left:var(--p);right:0;height:3px;border-radius:3px;background:#ffffff33}
    #vt-trilho input{-webkit-appearance:none;appearance:none;position:relative;width:100%;height:24px;margin:0;background:none;cursor:pointer}
    #vt-trilho input::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:14px;border-radius:50%;background:var(--dj-cor,#1ed760)}
    #vt-trilho input:focus-visible{outline:2px solid #fff;outline-offset:2px;border-radius:6px}

    .onda{position:absolute;left:0;top:50%;width:100%;height:16px;margin-top:-8px;pointer-events:none}

    #sl{display:flex;flex-direction:column;color:#fff;font-family:"Segoe UI Variable Display","Segoe UI",sans-serif}
    #sl canvas{width:100%;height:clamp(110px,22vh,240px)}
    #sl b{font-size:22px;font-weight:700;margin-top:20px}#sl span{font-size:15px;color:#ffffffa0;margin-top:4px}
    #tab-renderer:has(>#sl){position:relative}
    #tab-renderer>#sl{display:flex!important;position:absolute;left:0;right:0;top:110px;padding:0 24px;text-align:center}
    #vt-info>#sl{margin-top:5vh}
    #synced-lyrics-container.dj-sem .synced-lyrics-vlist>div>div:not(:has(.lyrics-picker)){visibility:hidden}
    .vt-i{border:0;background:none;color:#fff;padding:8px;cursor:pointer;line-height:0}.vt-i svg{width:22px;height:22px;fill:currentColor}
    @media(max-aspect-ratio:1/1){#vt.on,#vt.sem-letra{grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr);justify-items:center;gap:3vh}#vt-disco{justify-self:center;width:min(80vw,46vh)}#vt-info{height:100%;width:100%}}`;

  const vn = el("div", "vn"), cor = el("div", "vn-cor", vn), mesa = el("div", "vn-mesa", vn), prato = el("div", "vn-prato", mesa);
  const vira = el("div", "vn-vira", prato), disco = el("div", "vn-disco", vira), selo = el("div", "vn-selo", disco);
  const ladoB = el("div", "vn-lado", selo); el("b", "", ladoB).textContent = "B"; const ladoNome = el("span", "", ladoB), album = el("div", "vn-album", vn);
  el("div", "vn-brilho", prato);
  const adesivos = [0, 1, 2].map(() => { const i = el("img", "", mesa); i.className = "vn-adesivo"; i.alt = ""; i.hidden = true; return i; });
  // Braço desenhado apontando para baixo; o giro leva a agulha do sulco externo ao interno.
  const s = svg("svg", { id: "vn-braco", viewBox: "0 0 100 100" }, mesa);
  svg("circle", { cx: 88, cy: 16, r: 7.5, fill: "#1b1b1b", stroke: "#555", "stroke-width": .6 }, s);
  const braco = svg("g", { id: "vn-gira-braco" }, s);
  svg("rect", { x: 85.4, y: 3.5, width: 5.2, height: 7, rx: 1.2, fill: "#2a2a2a", stroke: "#666", "stroke-width": .4 }, braco);
  svg("path", { d: "M88 9V58", stroke: "#d5d5d5", "stroke-width": 1.5, "stroke-linecap": "round" }, braco);
  svg("path", { d: "M87.6 9V58", stroke: "#fff", "stroke-width": .35 }, braco);
  svg("rect", { x: 86, y: 57, width: 4, height: 9, rx: .8, fill: "#151515", stroke: "#777", "stroke-width": .35 }, braco);
  svg("circle", { cx: 88, cy: 16, r: 3.6, fill: "#c9c9c9", stroke: "#777", "stroke-width": .5 }, braco);

  const relogioMao = el("div", "vn-tempo", mesa);

  const ESTILOS = { fosco: "Preto fosco", madeira: "Madeira", claro: "Branco", capa: "Cor da capa", vidro: "Vidro" };
  const A = window.djAjustes, estiloDe = () => (A.v.estilo in ESTILOS ? A.v.estilo : "fosco");
  let capa = null;
  const novoBotao = (pai, f, id) => { const b = el("button", id, pai); b.className = "vn-b"; b.onclick = (e) => { e.stopPropagation(); f(); pintar(); }; return b; };
  const trocarEstilo = () => { const n = Object.keys(ESTILOS); A.mudar({ estilo: n[(n.indexOf(estiloDe()) + 1) % n.length] }); };
  const mp = () => document.querySelector("#movie_player");
  const tocar = (sel) => document.querySelector("ytmusic-player-bar " + sel)?.click();

  // ----- barra de progresso em onda, no ritmo do som -----
  const CALMO = matchMedia("(prefers-reduced-motion:reduce)");
  // quem avisa o tamanho é o navegador: perguntar a cada quadro o obrigava a refazer a conta da página inteira
  const medida = new ResizeObserver((v) => { for (const { target: o, contentRect: r } of v) { o.larg = r.width; o.alt = r.height; } });
  const onda = (pai) => { const o = el("canvas", "", pai); o.className = "onda"; o.setAttribute("aria-hidden", "true"); o.p = 0; medida.observe(o); return o; };
  let ondaBarra = null;
  const pintarBarra = () => {
    const feito = document.querySelector("ytmusic-player-bar #progress-bar #primaryProgress");
    if (!feito || ondaBarra?.isConnected) return;
    ondaBarra = onda(feito.closest("#sliderContainer"));
    const seguir = () => { ondaBarra.p = parseFloat(feito.style.transform.slice(7)) || 0; };  // "scaleX(0.4)", vale também durante o arraste
    new MutationObserver(seguir).observe(feito, { attributes: true, attributeFilter: ["style"] }); seguir();
  };
  let forca = 0, fase = 0, picoGrave = -60;
  const desenharOnda = (o) => {
    const r = devicePixelRatio, w = Math.round((o.larg || 0) * r), h = Math.round((o.alt || 0) * r), fim = o.p * w;
    const chave = [w, h, fim, forca > .01 ? fase : 0, corAtual].join();
    if (!w || o.chave === chave) return;
    o.chave = chave;
    if (o.width !== w || o.height !== h) { o.width = w; o.height = h; }
    const x = o.getContext("2d"), alt = (h / 2 - 1.5 * r) * forca;
    x.clearRect(0, 0, w, h); x.strokeStyle = corAtual; x.lineWidth = 2.6 * r; x.lineCap = "round"; x.beginPath();
    for (let i = 0; i <= fim; i += 2 * r) x.lineTo(i, h / 2 + alt * Math.min(1, (fim - i) / (36 * r)) * Math.sin(i / (28 * r) * 2 * Math.PI - fase));
    x.lineTo(fim, h / 2); x.stroke();
  };
  window.djForca = () => forca;
  let ultimoQuadro = 0;
  const animar = (agora) => {
    requestAnimationFrame(animar);
    const passou = agora - ultimoQuadro;
    if (passou < (sl.isConnected ? 15 : 30)) return;  // leve quando só a barra está na tela
    ultimoQuadro = agora;
    const tocando = document.querySelector("video")?.paused === false, faixas = lerSom();
    const grave = Math.max(...faixas.slice(0, 12)), som = grave > -200;
    if (som) picoGrave = Math.max(grave, picoGrave - .0015 * passou);
    const alvo = !tocando || A.v.barra === "reta" ? 0 : A.v.barra === "calma" ? .45 : som ? .18 + .82 * Math.max(0, Math.min(1, (grave - picoGrave + 20) / 20)) ** 1.5 : .5;
    forca += (alvo - forca) * (1 - Math.exp(-passou / (alvo > forca ? 60 : 260)));  // sobe na batida, desce devagar
    if (!CALMO.matches) fase = (fase + passou * .0039) % (2 * Math.PI);
    if (ondaBarra) desenharOnda(ondaBarra);
    if (aberta) { desenharOnda(ondaTela); if (tela.classList.contains("karaoke")) seguirLetra(mp()?.getCurrentTime?.() || 0); }
    if (sl.isConnected) desenhar(agora, faixas, tocando);
  };

  // ----- música sem letra: espectro do som -----
  const sl = el("div", "sl"), tinta = el("canvas", "", sl), slTitulo = el("b", "", sl), slTexto = el("span", "", sl);
  tinta.setAttribute("aria-hidden", "true"); medida.observe(tinta);
  let analisador = null, fonte = null, pico = -60;
  const N = 40, alturas = new Float32Array(N);
  document.addEventListener("peard:audio-can-play", ({ detail: { audioContext: c, audioSource: f } }) => {
    if (f === fonte) return;
    fonte = f; analisador = c.createAnalyser(); analisador.fftSize = 2048; analisador.smoothingTimeConstant = .75;
    f.connect(analisador);  // só escuta; a saída de som continua igual
  });
  const lerSom = () => {  // 50 Hz a 12 kHz em escala de ouvido, em dB
    if (!analisador) return Array(N).fill(-Infinity);
    const db = new Float32Array(analisador.frequencyBinCount), hz = analisador.context.sampleRate / analisador.fftSize;
    analisador.getFloatFrequencyData(db);
    return Array.from({ length: N }, (_, i) => {
      let m = -Infinity;
      for (let k = Math.floor(50 * 240 ** (i / N) / hz), z = Math.max(k + 1, 50 * 240 ** ((i + 1) / N) / hz); k < z; k++) m = Math.max(m, db[k]);
      return m + i * .45;  // agudos têm menos energia
    });
  };
  const desenhar = (agora, faixas, tocando) => {
    const r = devicePixelRatio, w = Math.round((tinta.larg || 0) * r), h = Math.round((tinta.alt || 0) * r);
    if (!w) return;
    if (tinta.width !== w || tinta.height !== h) { tinta.width = w; tinta.height = h; }
    const x = tinta.getContext("2d");
    // mede em relação ao pico recente, então funciona igual com o volume em 4 ou em 100
    const topo = Math.max(...faixas), som = topo > -200;
    if (som) pico = Math.max(topo, pico - .08);
    x.clearRect(0, 0, w, h); x.fillStyle = corAtual;
    const passo = w / N, larg = passo * .55;
    for (let i = 0; i < N; i++) {
      const alvo = !tocando ? 0 : som ? Math.max(0, Math.min(1, (faixas[i] - pico + 42) / 42)) ** 1.4 : .22 + .16 * Math.sin(agora / 420 + i * .45);
      alturas[i] += (alvo - alturas[i]) * (alvo > alturas[i] ? .45 : .12);
      const a = Math.max(larg, alturas[i] * h);
      x.globalAlpha = .35 + .65 * alturas[i];
      x.beginPath(); x.roundRect(i * passo + (passo - larg) / 2, (h - a) / 2, larg, a, larg / 2); x.fill();
    }
  };
  // casa: onde mostrar, ou null para tirar da tela
  const semLetra = (casa, m) => {
    if (!casa) return sl.remove();
    const so = /instrumental|karaok/i.test(m?.title + " " + m?.album) || (letra.instr && letra.chave === chaveDe(m));
    slTitulo.textContent = so ? "Instrumental" : "Sem letra por aqui";
    slTexto.textContent = so ? "Essa não tem letra, é só curtir o som." : "Não achei a letra dessa música, então fica o som dela.";
    if (sl.parentElement !== casa) casa.append(sl);
  };
  const chaveDe = (m) => (m?.title || "") + "|" + (m?.artist || "");
  // Aba "Letra" do player: o app mostra um erro ou uma carinha quando não acha a letra
  const pintarAba = (m) => {
    const aba = document.querySelector("#tab-renderer"), c = aba?.querySelector("#synced-lyrics-container");
    const visivel = c?.offsetHeight > 0 && !aberta;
    const texto = visivel ? [...c.querySelectorAll(".text-lyrics")].map((e) => e.textContent).join("").trim() : "";
    const vazia = visivel && !c.querySelector(".synced-line") && (!!c.querySelector("pre") || texto === "＼(〇_ｏ)／");
    c?.classList.toggle("dj-sem", vazia);
    if (!aberta) semLetra(vazia ? aba : null, m);
  };

  // ----- botões sobre a capa -----
  const botoes = el("div", "vn-botoes");
  const bEstilo = novoBotao(botoes, () => window.djSuave(trocarEstilo));
  const bVinil = novoBotao(botoes, () => window.djSuave(() => A.mudar({ vinil: !A.v.vinil })), "vn-botao");
  const bVirar = novoBotao(botoes, () => window.djVinil.virar()); bVirar.classList.add("vn-virar"); bVirar.textContent = "Virar o disco";
  novoBotao(botoes, () => window.djDisco?.tocar()).textContent = "Ouvir o disco";
  novoBotao(botoes, () => window.djCartao?.abrir()).textContent = "Cartão da letra";
  novoBotao(botoes, () => abrirTela(), "vn-tela").textContent = "Tela cheia";

  // ----- tela cheia -----
  const tela = el("div", "vt", document.body), fundo = el("div", "vt-fundo", tela), lugar = el("div", "vt-disco", tela);
  const info = el("div", "vt-info", tela), titulo = el("div", "vt-titulo", info), artista = el("div", "vt-artista", info), caixa = el("div", "vt-letra", info);
  const barra = el("div", "vt-barra", tela);
  const icone = (nome, d, f) => { const b = el("button", "", barra); b.className = "vt-i"; b.setAttribute("aria-label", nome); const v = svg("svg", { viewBox: "0 0 24 24" }, b); const c = svg("path", { d }, v); b.onclick = f; return c; };
  icone("Anterior", "M5 4h3v7l11-7v16L8 13v7H5z", () => tocar(".previous-button"));
  const iPlay = icone("Tocar ou pausar", "", () => tocar("#play-pause-button"));
  icone("Próxima", "M19 4h-3v7L5 4v16l11-7v7h3z", () => tocar(".next-button"));
  const trilho = el("div", "vt-trilho", barra), ondaTela = onda(trilho), busca = el("input", "", trilho);
  Object.assign(busca, { type: "range", min: 0, step: 1, value: 0 }); busca.setAttribute("aria-label", "Posição na música");
  let arrastando = false;
  const andar = () => { ondaTela.p = busca.max > 0 ? busca.value / busca.max : 0; trilho.style.setProperty("--p", ondaTela.p * 100 + "%"); };
  busca.oninput = () => { arrastando = true; andar(); };
  busca.onchange = () => { arrastando = false; mp()?.seekTo(+busca.value, true); };
  const bVirar2 = novoBotao(barra, () => window.djVinil.virar()); bVirar2.classList.add("vn-virar"); bVirar2.textContent = "Virar o disco";
  const bLetra = novoBotao(barra, () => { A.mudar({ letra: !A.v.letra }); });
  const bEstilo2 = novoBotao(barra, trocarEstilo);
  novoBotao(barra, () => window.djCartao?.abrir()).textContent = "Cartão";
  novoBotao(barra, () => fecharTela()).textContent = "Sair";
  let aberta = false, relogio = 0, ocioso = 0;
  const acordar = () => { tela.classList.remove("quieto"); clearTimeout(ocioso); ocioso = setTimeout(() => tela.classList.add("quieto"), 2500); };
  tela.addEventListener("mousemove", acordar);
  tela.addEventListener("click", (e) => e.stopPropagation());
  const abrirTela = () => {
    aberta = true; tela.classList.add("on"); acordar(); pintar();
    tela.requestFullscreen?.().catch(() => {});  // se o app negar, ainda cobre a janela inteira
    clearInterval(relogio); relogio = setInterval(pintar, 150);
  };
  const fecharTela = () => {
    if (!tela.classList.contains("on")) return;
    tela.classList.remove("on"); clearInterval(relogio);
    if (document.fullscreenElement === tela) document.exitFullscreen();
    setTimeout(() => { if (!tela.classList.contains("on")) { aberta = false; pintar(); } }, 280);  // o disco só volta depois que a tela sumiu
  };
  document.addEventListener("fullscreenchange", () => { if (!document.fullscreenElement) fecharTela(); });
  document.addEventListener("keydown", (e) => { if (aberta && e.key === "Escape") { e.stopPropagation(); fecharTela(); } }, true);

  // ----- letra (LRCLIB, base aberta) -----
  let letra = { chave: "", linhas: [], sinc: false, instr: false }, pedida = "", desde = 0, atual = -1;
  // tempo de cada palavra, no formato da LRCLIB (um YAML simples)
  const lerPalavras = (arq) => {
    const solta = (s) => (s[0] === "'" ? s.slice(1, -1).replace(/''/g, "'") : s[0] === '"' ? JSON.parse(s) : s), v = [];
    let l = null, w = null;
    for (const s of arq.slice(arq.indexOf("\nlines:") + 7).split("\n")) {
      let m;
      if (/^\S/.test(s) && s[0] !== "-") break;
      if ((m = s.match(/^- text: ?(.*)$/))) { v.push(l = { x: m[1], p: [] }); w = null; }
      else if (!l) continue;
      else if ((m = s.match(/^  (start|end)_ms: (\d+)/))) l[m[1] === "start" ? "t" : "fim"] = m[2] / 1000;
      else if ((m = s.match(/^  - text: ?(.*)$/))) l.p.push(w = { x: solta(m[1]) });
      else if (w && (m = s.match(/^    start_ms: (\d+)/))) w.t = m[1] / 1000;
      else if (!w && !/^  words:/.test(s) && s.trim()) l.x += " " + s.trim();  // frase comprida, quebrada em duas linhas
    }
    const saida = []; let fim = 0;
    for (const x of v) {
      if (!(x.t >= 0) || x.p.some((w) => !(w.t >= 0))) continue;
      x.x = x.p.length ? x.p.map((w) => w.x).join("").trim() : solta(x.x); if (!x.x) continue;
      if (x.t - fim > 6) saida.push({ t: fim, x: "♪", p: [] });
      saida.push(x); fim = x.fim || x.t;
    }
    return saida;
  };
  // sem o tempo das palavras, divide o da frase pelo tamanho de cada uma
  const estimar = (l, prox) => {
    if (l.p?.length || l.x === "♪") return;
    const ps = l.x.split(/(?<=\s)/), n = l.x.length, dur = Math.min(prox ? prox.t - l.t : 8, .5 + n * .085); let foi = 0;
    l.p = ps.map((x) => { const w = { x, t: l.t + dur * foi / n }; foi += x.length; return w; }); l.fim = l.t + dur;
  };
  const buscarLetra = async (chave, nome, quem, dur) => {
    const limpo = nome.replace(/\s*[([].*?[)\]]/g, "").replace(/\s+-\s+.*(remaster|live|version|edit).*$/i, "").trim();
    const primeiro = quem.split(/, | e | & /)[0];
    let achadas = [];
    for (const [n, a] of [[nome, quem], [limpo || nome, primeiro]]) {
      const r = await fetch("https://lrclib.net/api/search?" + new URLSearchParams({ track_name: n, artist_name: a }), { signal: AbortSignal.timeout(10000) }).then((r) => (r.ok ? r.json() : [])).catch(() => []);
      achadas.push(...r);
      if (achadas.some((x) => x.syncedLyrics && Math.abs(x.duration - dur) <= 3)) break;
    }
    achadas = achadas.map((x) => ({ ...x, dif: Math.abs(x.duration - dur) })).sort((a, b) => a.dif - b.dif);
    let porPalavra = [];
    try { const w = achadas.find((x) => x.hasWordSync && x.lyricsfile && x.dif <= 2); if (w) porPalavra = lerPalavras(w.lyricsfile); } catch { /* arquivo estranho: usa a letra por frase */ }
    const s = porPalavra.length > 3 || achadas.find((x) => x.syncedLyrics && x.dif <= 3), l = achadas.find((x) => x.plainLyrics && x.dif <= 15);
    const linhas = s === true ? porPalavra : s ? s.syncedLyrics.split("\n").map((x) => x.match(/^\[(\d+):(\d+(?:\.\d+)?)\]\s*(.*)$/)).filter(Boolean).map((m) => ({ t: m[1] * 60 + +m[2], x: m[3] || "♪" })).filter((l, i, v) => l.x !== "♪" || v[i - 1]?.x !== "♪")
      : l ? l.plainLyrics.split("\n").filter((x) => x.trim()).map((x) => ({ x })) : [];
    if (pedida !== chave) return;  // a música já mudou
    letra = { chave, linhas, sinc: !!s, instr: !linhas.length && achadas.some((x) => x.instrumental && x.dif <= 3) }; atual = -1;
    if (s) linhas.forEach((x, i) => estimar(x, linhas[i + 1]));
    caixa.classList.toggle("solta", !s); caixa.scrollTop = 0;
    caixa.replaceChildren(...linhas.map((l) => { const b = document.createElement("button"); if (l.p?.length) for (const w of l.p) el("span", "", b).textContent = w.x; else b.textContent = l.x; if (s) b.onclick = () => mp()?.seekTo(l.t, true); else b.tabIndex = -1; return b; }));
  };
  window.djLetra = async () => {  // para o cartão da letra
    const m = navigator.mediaSession.metadata, d = mp()?.getDuration?.() || 0, chave = chaveDe(m);
    if (m?.title && letra.chave !== chave) { pedida = chave; await buscarLetra(chave, m.title, m.artist || "", d); }
    return { linhas: letra.chave === chave ? letra.linhas : [], agora: mp()?.getCurrentTime?.() || 0, titulo: m?.title || "", artista: m?.artist || "", capa: m?.artwork?.at(-1)?.src || "" };
  };
  // ----- cor tirada da capa -----
  let corAtual = "#1ed760", corCapa = corAtual;
  const aplicarCor = () => {
    corAtual = A.v.cor === "capa" ? corCapa : `hsl(from ${/^#[0-9a-f]{6}$/i.test(A.v.cor) ? A.v.cor : "#1ed760"} h s max(l, 62))`;  // escura demais some no fundo preto
    document.documentElement.style.setProperty("--dj-cor", corAtual);
    corAtual = getComputedStyle(provaCor).color;  // o canvas e o mini player querem a cor pronta
  };
  const provaCor = el("i", "", document.body); provaCor.style.cssText = "display:none;color:var(--dj-cor)";
  const corDe = window.djCorDe = (img) => {
    let h = 0, s = 0, l = .92;  // capa sem cor: quase branco
    try {
      const c = document.createElement("canvas"); c.width = c.height = 40;
      const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0, 40, 40);
      const d = x.getImageData(0, 0, 40, 40).data, tons = Array.from({ length: 24 }, () => [0, 0, 0, 0]);
      for (let i = 0; i < d.length; i += 4) {
        const [r, g, b] = [d[i] / 255, d[i + 1] / 255, d[i + 2] / 255], M = Math.max(r, g, b), k = M - Math.min(r, g, b);
        if (k < .15) continue;
        const a = ((M === r ? (g - b) / k : M === g ? 2 + (b - r) / k : 4 + (r - g) / k) * 60 + 360) % 360;
        const t = tons[Math.floor(a / 15)]; t[0] += k * k; t[1] += k * k * a; t[2] += k * k * (k / M); t[3]++;
      }
      const t = tons.reduce((a, b) => (b[0] > a[0] ? b : a));
      if (t[3] >= 16) { h = t[1] / t[0]; s = Math.max(.6, Math.min(.9, t[2] / t[0])); l = h > 220 && h < 290 ? .72 : .6; }  // azul e roxo precisam de mais luz no fundo preto
      return `hsl(${h.toFixed(0)} ${(s * 100).toFixed(0)}% ${(l * 100).toFixed(0)}%)`;
    } catch { return "#1ed760"; }
  };
  const usarCor = (img) => {
    corCapa = corDe(img); aplicarCor(); document.dispatchEvent(new CustomEvent("dj-capa", { detail: img }));
  };

  // ----- troca de disco -----
  let trocando = false;
  const vestir = (src) => { for (const e of [selo, cor, fundo]) e.style.backgroundImage = src ? `url(${JSON.stringify(src)})` : ""; };
  const trocarDisco = async (src, visivel) => {
    capa = src;
    const img = new Image(); img.crossOrigin = "anonymous"; img.src = src;
    await Promise.race([img.decode().catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
    if (capa !== src) return;  // já trocou de novo
    usarCor(img);
    if (!visivel || !A.v.troca || CALMO.matches || trocando) return vestir(src);
    trocando = true; pintar();  // o braço sobe e sai de cima
    // animação em CSS: o YouTube troca o element.animate() por um antigo, que não serve aqui
    const g = new DOMMatrix(getComputedStyle(disco).transform), volta = (Math.atan2(g.b, g.a) / (2 * Math.PI) + 1) % 1;
    const velho = disco.cloneNode(true);
    velho.style.animationDelay = `${-A.v.giro * volta}s, .45s`; velho.className = "sai";
    disco.after(velho); disco.className = "entra"; vn.classList.add("troca");
    vestir(src);
    await new Promise((r) => setTimeout(r, 2600));
    velho.remove(); disco.className = ""; vn.classList.remove("troca"); trocando = false;
    if (capa !== src) vestir(capa);  // pulou durante a troca
    pintar();  // a agulha desce
  };

  let mao = null, giroMao = 0, erguida = false, angulo = -8;  // mao: o que você está segurando
  const virarBraco = (parte) => { braco.style.transform = `rotate(${angulo = parte === null ? -8 : 9.5 + 24 * Math.min(1, parte)}deg)`; };

  // ----- virar do lado A para o B: com a mão, pelo botão ou sozinho -----
  let lado = null, graus = 0, virando = false, foiB = false;
  const inclinar = (g) => {  // passou da metade, o que se vê já é o outro lado
    graus = g; const b = Math.abs(g) > 90;
    vira.style.transform = g ? `perspective(1400px) rotateY(${b ? g - 180 * Math.sign(g) : g}deg) scale(${1.03 + .05 * Math.sin(Math.min(Math.PI, Math.abs(g) * Math.PI / 180))})` : "";
    vn.classList.toggle("lado-b", b || foiB);
  };
  const girarAte = (fim) => new Promise((ok) => {
    const de = graus, t0 = performance.now(), dur = CALMO.matches ? 0 : 250 + 4 * Math.abs(fim - de);
    const quadro = (agora) => { const p = dur ? Math.min(1, Math.max(0, agora - t0) / dur) : 1; inclinar(de + (fim - de) * (p * p * (3 - 2 * p))); if (p < 1) requestAnimationFrame(quadro); else ok(); };
    if (document.hidden) { inclinar(fim); ok(); } else requestAnimationFrame(quadro);
  });
  window.djVinil = {
    pintar: () => pintar(),
    aVista: () => vn.style.display !== "none" && vn.offsetWidth > 0 && !document.hidden,
    async virar(sentido = -1) {
      if (virando || !lado?.esperando) return;
      virando = true; vn.classList.add("vira"); vn.classList.remove("espera");
      await girarAte(180 * (Math.sign(graus) || sentido));
      foiB = true; graus = 0; vira.style.transform = ""; vn.classList.remove("vira"); virando = false;
      window.djDisco.seguir();
    },
  };
  const pintarLado = () => {
    lado = window.djDisco?.estado() || null;
    const espera = !!lado?.esperando && !virando && mao?.tipo !== "virar";
    if (!virando && mao?.tipo !== "virar") { foiB = lado?.lado === "B"; vn.classList.toggle("lado-b", foiB); }
    vn.classList.toggle("espera", espera); botoes.classList.toggle("espera", !!lado?.esperando);
    bVirar.style.display = bVirar2.style.display = lado?.esperando ? "" : "none";
    ladoNome.textContent = lado?.nome || "";
    album.textContent = !lado ? "" : lado.esperando ? `Acabou o lado A. Vire o disco (vira sozinho em ${lado.falta} s)` : `${lado.nome}${lado.lado ? ", lado " + lado.lado : ""}, faixa ${lado.faixa} de ${lado.de}`;
  };
  document.addEventListener("dj-lado", () => pintar());

  // acende a frase e preenche cada palavra enquanto ela é cantada
  const seguirLetra = (t) => {
    if (!letra.sinc) return;
    const v = letra.linhas; let i = atual;
    if (!(i >= 0 && v[i].t <= t + .12 && !(v[i + 1]?.t <= t + .12))) { i = -1; while (i + 1 < v.length && v[i + 1].t <= t + .12) i++; }
    if (i !== atual) {
      for (const k of [-1, 0, 1]) caixa.children[atual + k]?.classList.remove("agora", "perto");
      atual = i;
      for (const k of [-1, 1]) caixa.children[i + k]?.classList.add("perto");
      const b = caixa.children[i];
      if (b) { b.classList.add("agora"); for (const s of b.children) s.k = -1; caixa.scrollTo({ top: b.offsetTop - caixa.offsetTop - caixa.clientHeight * .4, behavior: "smooth" }); }
    }
    const ps = v[i]?.p, b = caixa.children[i]; if (!ps?.length || !b) return;
    ps.forEach((w, n) => {
      const fim = ps[n + 1]?.t ?? Math.max(w.t + .2, v[i].fim || w.t + .5), k = Math.round(Math.max(0, Math.min(1, (t - w.t) / Math.max(.05, fim - w.t))) * 100), s = b.children[n];
      if (s && s.k !== k) { s.k = k; s.style.setProperty("--k", k * 1.16 - 8 + "%"); }
    });
  };
  // busca a letra 1 s depois da troca, quando a duração já é a da música nova
  let vista = "";
  const cuidarDaLetra = (m, d) => {
    const chave = chaveDe(m);
    if (vista !== chave) { vista = chave; desde = Date.now(); }
    if (m?.title && d && pedida !== chave && Date.now() - desde > 1000) { pedida = chave; buscarLetra(chave, m.title, m.artist || "", d); }
  };
  const pintarTela = (m, t, d, parado) => {
    const chave = chaveDe(m);
    if (titulo.textContent !== (m?.title || "")) titulo.textContent = m?.title || "";
    artista.textContent = m?.artist || "";
    cuidarDaLetra(m, d);
    const tem = A.v.letra && letra.chave === chave && letra.linhas.length > 0;
    const nada = letra.chave === chave && !letra.linhas.length;
    tela.classList.toggle("sem-letra", !tem); tela.classList.toggle("karaoke", tem && letra.sinc);
    semLetra(A.v.letra && nada ? info : null, m);
    if (!arrastando) { busca.max = Math.floor(d); busca.value = t; andar(); }
    iPlay.setAttribute("d", parado ? "M7 4l14 8-14 8z" : "M6 4h4v16H6zM14 4h4v16h-4z");
    bLetra.textContent = nada ? (A.v.letra ? "Ocultar ondas" : "Mostrar ondas") : A.v.letra ? "Ocultar letra" : "Mostrar letra";
    bEstilo2.textContent = ESTILOS[estiloDe()];
  };

  const pintar = () => {
    const parado = document.querySelector("video")?.paused !== false;
    avisarMini(); pintarBarra(); pintarAba(navigator.mediaSession.metadata);
    const player = document.querySelector("ytmusic-player"), img = player?.querySelector("#song-image");
    if (!img) return;
    const casa = aberta ? lugar : img;
    if (vn.parentElement !== casa) casa.append(vn);
    if (botoes.parentElement !== player) player.append(botoes);
    const w = aberta ? lugar.clientWidth : player.clientWidth, h = aberta ? w : Math.min(player.clientHeight, img.clientHeight || Infinity);
    const pagina = player.hasAttribute("player-page-open") && h > 200;  // só no player aberto, não na miniatura
    const mostra = aberta || (A.v.vinil && pagina);
    vn.style.display = mostra ? "" : "none"; img.classList.toggle("com-vinil", mostra && !aberta);
    botoes.style.display = pagina && img.offsetHeight ? "" : "none";
    bVinil.textContent = A.v.vinil ? "Ver capa" : "Ver vinil";
    bEstilo.style.display = A.v.vinil ? "" : "none"; bEstilo.textContent = ESTILOS[estiloDe()];
    const m = navigator.mediaSession.metadata, src = m?.artwork?.at(-1)?.src || "";
    if (src && src !== capa) { const troca = mostra && !!capa && !lado; trocarDisco(src, troca); }
    if (!mostra) return;
    pintarLado();
    vn.dataset.estilo = estiloDe();
    vn.style.height = h + "px";
    mesa.style.width = Math.min(w, h) + "px";
    const t = mp()?.getCurrentTime?.() || 0, d = mp()?.getDuration?.() || 0;
    if (!mao) {
      vn.classList.toggle("parado", parado); if (!parado) erguida = false;
      virarBraco(trocando || erguida || lado?.esperando || (parado && t < 1) ? null : d ? t / d : 0);
    }
    if (aberta) pintarTela(m, t, d, parado);
  };
  // ----- pegar o disco e a agulha com o mouse -----
  const POR_VOLTA = 10;  // segundos que uma volta do disco anda na música
  const horaDe = (t) => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
  const anguloDisco = (e) => { const r = prato.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2); };
  const anguloBraco = (e) => { const r = s.getBoundingClientRect(), u = 100 / r.width; return Math.atan2(88 - (e.clientX - r.left) * u, (e.clientY - r.top) * u - 16) * 180 / Math.PI; };
  const emVolta = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
  const comecar = (e, tipo) => {
    const p = mp(), d = p?.getDuration?.() || 0;
    if (e.button || trocando || mao || virando || !d) return;
    if (lado?.esperando) { if (tipo === "disco") { mao = { tipo: "virar", x: e.clientX, y: e.clientY }; vn.classList.remove("espera"); vn.classList.add("vira"); } return; }
    mao = { tipo, d, t: p.getCurrentTime(), x: e.clientX, y: e.clientY, mexeu: false, tocava: false, voltas: 0, ang: angulo, a: tipo === "disco" ? anguloDisco(e) : anguloBraco(e) };
    if (tipo === "braco") e.stopPropagation();
  };
  // O YouTube tem uma camada transparente em cima da capa, então o que está debaixo do mouse é achado pela posição.
  const oQueTem = (e) => {
    if (vn.style.display === "none" || !vn.offsetWidth || !e.target.closest?.("ytmusic-player, #vt-disco") || e.target.closest("button, #vn-botoes, ytmusic-player-bar")) return "";
    const r = s.getBoundingClientRect(), u = 100 / r.width, x = (e.clientX - r.left) * u - 88, y = (e.clientY - r.top) * u - 16;
    const a = angulo * Math.PI / 180, lado = x * Math.cos(a) + y * Math.sin(a), longe = y * Math.cos(a) - x * Math.sin(a);  // no eixo do braço
    if (Math.abs(lado) < 4.5 && longe > -13 && longe < 52) return "braco";
    const p = prato.getBoundingClientRect();
    return Math.hypot(e.clientX - p.left - p.width / 2, e.clientY - p.top - p.height / 2) < p.width / 2 ? "disco" : "";
  };
  let marcado = null;
  const cursor = (e) => {
    const qual = mao?.mexeu ? "segura" : mao?.tipo || oQueTem(e), onde = qual ? vn.closest("ytmusic-player, #vt") : null;
    if (marcado && marcado !== onde) { marcado.removeAttribute("data-vn-mao"); marcado = null; }
    if (onde && onde.getAttribute("data-vn-mao") !== qual) { onde.setAttribute("data-vn-mao", qual); marcado = onde; }
  };
  const mexer = (e) => {
    const m = mao; if (!m) return;
    if (m.tipo === "virar") { m.mexeu = true; return inclinar(Math.max(-180, Math.min(180, (e.clientX - m.x) / prato.offsetWidth * 230))); }
    if (!m.mexeu) {
      if (Math.hypot(e.clientX - m.x, e.clientY - m.y) < 4) return;
      m.mexeu = true; m.tocava = document.querySelector("video")?.paused === false; m.t = mp().getCurrentTime(); m.inicio = m.t; mp().pauseVideo(); vn.classList.add("mao", "parado");
      if (m.tipo === "disco") { window.djSom?.pegar(m.t); let antes = 0, quando = performance.now(), vel = 0; const quadro = (agora) => { if (mao !== m) return; const dt = (agora - quando) / 1000; if (dt > 0) { vel += ((m.voltas - antes) / dt - vel) * .5; antes = m.voltas; quando = agora; window.djSom?.mover(vel); } requestAnimationFrame(quadro); }; requestAnimationFrame(quadro); }
    }
    if (m.tipo === "disco") {
      const a = anguloDisco(e), da = emVolta(a - m.a); m.a = a; m.voltas += da / (2 * Math.PI); giroMao += da; disco.style.rotate = giroMao + "rad";
      m.t = Math.max(0, Math.min(m.d - 1, m.inicio + m.voltas * POR_VOLTA)); relogioMao.textContent = horaDe(m.t); virarBraco(m.t / m.d);
    } else {
      const a = anguloBraco(e); m.ang = Math.max(-8, Math.min(33.5, m.ang + a - m.a)); m.a = a; m.fora = m.ang < 6; m.t = Math.max(0, Math.min(m.d - 1, (m.ang - 9.5) / 24 * m.d));
      relogioMao.textContent = m.fora ? "Pausar" : horaDe(m.t); braco.style.transform = `rotate(${angulo = m.ang}deg)`;
    }
  };
  const acabar = (e) => {
    const m = mao, p = mp(); if (!m) return;
    mao = null; vn.classList.remove("mao");
    if (m.tipo === "virar") {
      if (m.mexeu) { engolir = true; setTimeout(() => { engolir = false; }, 50); }
      if (Math.abs(graus) > 50) { window.djPonte?.pedir("feito", "virada"); window.djVinil.virar(); } else girarAte(0).then(() => { vn.classList.remove("vira"); pintar(); });
      return;
    }
    if (m.tipo === "disco") window.djSom?.soltar();
    if (m.mexeu || m.tipo === "braco") { engolir = true; setTimeout(() => { engolir = false; }, 50); }  // o clique que vem junto com o soltar não é um clique
    if (e.type === "pointerup" && m.tipo === "braco" && !m.mexeu) { const toca = document.querySelector("video")?.paused === false; erguida = toca; if (toca) p.pauseVideo(); else p.playVideo(); }
    else if (m.mexeu) {
      if (m.fora) erguida = true; else { p.seekTo(m.t, true); if (m.tocava || m.tipo === "braco") p.playVideo(); }
    }
    pintar();
  };
  let engolir = false;
  addEventListener("pointerdown", (e) => { const tipo = oQueTem(e); if (tipo) comecar(e, tipo); }, true);
  addEventListener("pointermove", (e) => { if (mao) { e.preventDefault(); mexer(e); } cursor(e); }, true);
  for (const n of ["pointerup", "pointercancel", "blur"]) addEventListener(n, (e) => { if (mao && (n !== "blur" || e.target === window)) acabar(e); }, true);
  for (const n of ["click", "dblclick"]) addEventListener(n, (e) => { if (engolir) { e.stopPropagation(); e.preventDefault(); } }, true);
  addEventListener("dragstart", (e) => { if (mao) e.preventDefault(); }, true);

  // ----- mini player -----
  let enviado = "";
  const avisarMini = () => {
    if (!A.v.mini) return;
    const m = navigator.mediaSession.metadata, d = Math.round(mp()?.getDuration?.() || 0);
    const comLetra = A.v.letraMini && letra.sinc && letra.chave === chaveDe(m), t = mp()?.getCurrentTime?.() || 0;
    if (A.v.letraMini) cuidarDaLetra(m, d);
    // vão a frase de agora e as próximas: o relógio do mini player acerta a hora de cada uma
    const i = comLetra ? letra.linhas.findLastIndex((l) => l.t <= t) : 0;
    const s = { letra: comLetra ? letra.linhas.slice(Math.max(0, i), i + 4).map((l) => [l.t, l.x]) : null, nome: m?.title, quem: m?.artist, capa: m?.artwork?.at(-1)?.src || "", parado: document.querySelector("video")?.paused !== false, t: Math.floor(t), d, cor: corAtual };
    const j = JSON.stringify(s); if (j !== enviado) { enviado = j; window.ipcRenderer?.send("dj:estado", { ...s, t }); }
  };
  // prêmios das conquistas: cor do disco e até 3 adesivos na madeira
  const enfeitar = () => {
    vn.toggleAttribute("data-cor", !!A.v.disco.css); vn.style.setProperty("--vinil", A.v.disco.css || "");
    adesivos.forEach((i, n) => { const img = A.v.adesivos[n]?.img || ""; i.hidden = !img.startsWith("data:image/svg+xml,"); if (!i.hidden && i.src !== img) i.src = img; });
  };
  const aoAjustar = (k) => {
    if (k.includes("disco") || k.includes("adesivos")) enfeitar();
    if (k.includes("mini") || k.includes("letraMini")) { enviado = ""; avisarMini(); window.ipcRenderer?.send("dj:mini", A.v.mini); }
    if (k.includes("cor")) aplicarCor();
    if (k.includes("giro")) vn.style.setProperty("--giro", A.v.giro + "s");
    pintar();
  };
  addEventListener("dj-ajuste", (e) => aoAjustar(e.detail));
  aoAjustar(["mini", "cor", "giro", "disco"]);

  requestAnimationFrame(animar);
  setInterval(() => requestIdleCallback(pintar, { timeout: 400 }), 250);  // nas folgas, para não disputar com o YouTube
  for (const e of ["play", "pause"]) document.addEventListener(e, pintar, true);
  pintar();
}

// Transição com sobreposição: guarda em memória o áudio que o player já recebeu adiantado e, quando a
// música troca, toca a continuação da antiga por cima da nova. Sem esse áudio, fica o fade comum.
function mistura() {
  if (window.__mistura || location.host !== "music.youtube.com") return;
  const A = window.djAjustes, PULO = 2.5;  // segundos de sobreposição ao pular; no fim da música vale o ajuste
  const faixas = [], fluxos = new WeakMap();
  const juntar = (v) => { const r = new Uint8Array(v.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of v) { r.set(x, i); i += x.length; } return r; };
  const tipo = (u, i = 0) => String.fromCharCode(...u.subarray(i + 4, i + 8));
  const achar = (u, nome) => { for (let i = 0; i + 8 <= u.length; i++) if (u[i + 4] === nome.charCodeAt(0) && tipo(u, i) === nome) return new DataView(u.buffer, u.byteOffset + i + 8); };
  // ponytail: só MP4/AAC, que é o que pedimos ao YouTube; em outro formato cai no fade comum
  const guardar = (sb, b) => {
    const u = new Uint8Array(b.buffer ?? b, b.byteOffset ?? 0, b.byteLength), novo = ["ftyp", "styp", "sidx", "moof"].includes(tipo(u));
    let f = fluxos.get(sb);
    if (!f) fluxos.set(sb, f = { resto: new Uint8Array(), ativo: false });
    if (novo) { f.resto = new Uint8Array(); if (tipo(u) === "ftyp") f.ativo = true; }
    if (!f.ativo) return;
    let r = juntar([f.resto, u]);
    while (r.length >= 8) {
      const n = new DataView(r.buffer, r.byteOffset).getUint32(0), t = tipo(r);
      if (n < 8 || n > 3e7) { f.ativo = false; r = new Uint8Array(); break; }
      if (r.length < n) break;
      const caixa = r.slice(0, n); r = r.subarray(n);
      if (t === "ftyp") f.ftyp = caixa;
      else if (t === "moov") {
        if (!achar(caixa, "mp4a")) { f.ativo = false; r = new Uint8Array(); break; }
        const m = achar(caixa, "mdhd"), h = achar(caixa, "mvhd"), x = achar(caixa, "mehd"), v1 = m.getUint8(0) === 1;
        const total = x ? (x.getUint8(0) ? Number(x.getBigUint64(4)) : x.getUint32(4)) : h.getUint8(0) ? Number(h.getBigUint64(24)) : h.getUint32(16);
        f.faixa = { inicio: juntar([f.ftyp, caixa]), escala: m.getUint32(v1 ? 20 : 12), dur: total / h.getUint32(h.getUint8(0) ? 20 : 12), partes: new Map(), ate: new Map() };
        faixas.push(f.faixa); if (faixas.length > 3) faixas.shift();
      } else if (t === "moof") f.moof = caixa;
      else if (t === "mdat" && f.moof && f.faixa) {
        const d = achar(f.moof, "tfdt"), p = f.faixa.partes, ini = (d.getUint8(0) ? Number(d.getBigUint64(4)) : d.getUint32(4)) / f.faixa.escala;
        p.set(ini, juntar([f.moof, caixa])); f.faixa.ate.set(ini, ini + (achar(f.moof, "trun")?.getUint32(4) || 0) * 1024 / f.faixa.escala);  // 1024 amostras por quadro de AAC
        if (p.size > 60) p.delete(p.keys().next().value);  // uns 10 minutos de música, perto de 10 MB
        f.moof = null;
      }
    }
    f.resto = r.slice();
  };
  // conta grátis e videoclipe costumam vir em Opus, que não dá para emendar: diz ao YouTube que só há AAC
  for (const T of [window.MediaSource, window.ManagedMediaSource].filter(Boolean)) { const pode = T.isTypeSupported.bind(T); T.isTypeSupported = (t) => !/opus|vorbis/i.test(t) && pode(t); }
  const S = SourceBuffer.prototype, original = S.appendBuffer;
  S.appendBuffer = function (b) { try { guardar(this, b); } catch (e) { console.error("Mistura:", e); } return original.call(this, b); };

  let ctx = null, pronto = null, lendo = false, lido = 0, ultimo = {}, avancei = "", tocando = null, parado = 0, voltas = 0;
  // ----- som: música -> nível -> graves/voz/agudos -> saída -----
  const SONS = { natural: [0, 0, 0], graves: [5, 0, 0], voz: [-3, 4, 0], brilho: [0, 1, 4] };  // dB
  let nivel = null, filtros = null, fonte = null;
  document.addEventListener("peard:audio-can-play", ({ detail: { audioContext: c, audioSource: f } }) => {
    if (f === fonte) return;
    ctx = c; fonte = f; nivel = c.createGain();
    filtros = [["lowshelf", 110], ["peaking", 2600], ["highshelf", 7500]].map(([type, frequency]) => new BiquadFilterNode(c, { type, frequency, Q: .8, gain: 0 }));
    nivel.connect(filtros[0]).connect(filtros[1]).connect(filtros[2]).connect(c.destination);
    f.connect(nivel); f.disconnect(c.destination);
    ajustarSom(true);
  });
  const ajustarSom = (ja) => {
    if (!nivel) return;
    const eq = SONS[A.v.eq] || SONS.natural, p = mp(), a = p?.getPlayerResponse?.()?.playerConfig?.audioConfig, medida = a?.trackAbsoluteLoudnessLkfs;
    // o YouTube já segura o que passa de -7; daqui em diante tudo vai para -14, como no Spotify
    const db = A.v.nivelar && Number.isFinite(medida) ? Math.max(-8, Math.min(6, -14 - Math.min(medida, a.loudnessTargetLkfs ?? -7))) : 0;
    // nunca passa do máximo digital, então não distorce mesmo com o volume em 100
    const g = Math.min(10 ** (db / 20), 1 / Math.max(.01, (p?.getVolume?.() ?? 100) / 100 * 10 ** (Math.max(0, ...eq) / 20)));
    if (Math.abs(g - nivel.alvo) > .005 || ja) { nivel.alvo = g; nivel.gain.cancelScheduledValues(0); nivel.gain.setTargetAtTime(g, ctx.currentTime, ja ? .001 : .15); }
    filtros.forEach((f, i) => { if (f.gain.value !== eq[i]) f.gain.setTargetAtTime(eq[i], ctx.currentTime, .05); });
  };
  addEventListener("dj-ajuste", () => ajustarSom());
  const mp = () => document.querySelector("#movie_player");
  const preparar = async (id, t, d) => {
    if (lendo || !ctx || (pronto?.id === id && performance.now() - lido < 1000) || (pronto?.id === id && pronto.ini <= t && pronto.fim >= Math.min(t + A.v.fim + 1, d - 1))) return;
    const fx = faixas.findLast((x) => Math.abs(x.dur - d) < 1.5 && x.partes.size);
    if (!fx) return;
    const ts = [...fx.partes.keys()].sort((a, b) => a - b), i = ts.findLastIndex((x) => x <= t);
    if (i < 0) return;
    lendo = true; lido = performance.now();
    try {
      const usar = ts.slice(i).filter((x) => x < t + A.v.fim + 4);
      const buf = await ctx.decodeAudioData(juntar([fx.inicio, ...usar.map((x) => fx.partes.get(x))]).buffer);
      pronto = { id, buf, ini: ts[i], fim: ts[i] + buf.duration };
    } catch (e) { console.error("Mistura:", e); } finally { lendo = false; }
  };
  const calar = (seg) => {
    if (!tocando) return;
    const { g, src } = tocando, a = ctx.currentTime; tocando = null;
    g.gain.cancelScheduledValues(a); g.gain.setTargetAtTime(0, a, seg / 4); src.stop(a + seg);
  };
  const cauda = (u) => {
    const pos = u.t + (performance.now() - u.quando) / 1000 - pronto.ini + .036;  // atraso do codec, medido
    const dur = Math.min(u.id === avancei ? A.v.fim : A.v.pulo ? PULO : 0, pronto.buf.duration - pos);
    if (pos < 0 || dur < .3) return;
    calar(.2);
    const src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = pronto.buf; src.connect(g).connect(filtros[0]);
    g.gain.setValueCurveAtTime(Float32Array.from({ length: 64 }, (_, i) => u.vol * u.nivel * Math.cos(i / 63 * Math.PI / 2)), ctx.currentTime, dur);
    src.start(0, pos, dur);
    const eu = tocando = { g, src }; src.onended = () => { if (tocando === eu) tocando = null; };
    window.__mistura.vezes++;
  };
  // ----- pedaço da música atual, do que o app já baixou; null se ainda falta algum pedaço -----
  const trecho = async (de, dur) => {
    const d = mp()?.getDuration?.() || 0, fx = ctx && faixas.findLast((x) => Math.abs(x.dur - d) < 1.5 && x.partes.size);
    if (!fx) return null;
    const fim = Math.min(de + dur, d - .1), ts = [...fx.partes.keys()].sort((a, b) => a - b), i = ts.findLastIndex((x) => x <= de + .02), usar = i < 0 ? [] : ts.slice(i).filter((x) => x < fim);
    if (!usar.length || usar.some((x, k) => fx.ate.get(x) < (usar[k + 1] ?? fim) - .1)) return null;
    const buf = await ctx.decodeAudioData(juntar([fx.inicio, ...usar.map((x) => fx.partes.get(x))]).buffer), hz = buf.sampleRate;
    const a = Math.max(0, Math.round((de - usar[0] + .036) * hz)), n = Math.min(Math.round((fim - de) * hz), buf.length - a);
    if (n < hz / 2) return null;
    const saida = new AudioBuffer({ length: n, numberOfChannels: buf.numberOfChannels, sampleRate: hz });
    for (let c = 0; c < buf.numberOfChannels; c++) saida.copyToChannel(buf.getChannelData(c).subarray(a, a + n), c);
    return saida;
  };
  // ----- trecho por cima de tudo: pausa a música, toca e devolve de onde parou -----
  let vin = null;
  const vinheta = async (buf, ganho) => {
    const v = document.querySelector("video"), p = mp();
    if (vin || !ctx || !filtros || !v) return false;
    if (ctx.state === "suspended") await ctx.resume();
    const tocava = !v.paused, id = p.getVideoData().video_id, t0 = performance.now(), a = ctx.currentTime + (tocava ? .25 : .02), dur = buf.duration;
    const src = ctx.createBufferSource(), env = ctx.createGain(), vol = ctx.createGain(), eu = vin = {}, alto = () => (v.muted ? 0 : v.volume * ganho);
    src.buffer = buf; src.connect(env).connect(vol).connect(filtros[0]);
    env.gain.setValueAtTime(0, a); env.gain.linearRampToValueAtTime(1, a + .06); env.gain.setValueAtTime(1, a + dur - 1.4); env.gain.linearRampToValueAtTime(0, a + dur - .05);
    vol.gain.value = alto(); src.start(a); calar(.2);
    if (tocava) { nivel.gain.cancelScheduledValues(0); nivel.gain.setTargetAtTime(0, ctx.currentTime, .07); setTimeout(() => { if (vin === eu) p.pauseVideo(); }, 300); }
    for (let passou = 0; passou < dur * 1000 + 250; passou = performance.now() - t0) {
      await new Promise((ok) => setTimeout(ok, 80));
      vol.gain.setTargetAtTime(alto(), ctx.currentTime, .05);  // o volume sobe junto quando o round acaba
      if (passou > 900 && !v.paused) break;  // você deu play no meio: a música manda
    }
    env.gain.cancelScheduledValues(0); env.gain.setTargetAtTime(0, ctx.currentTime, .04); src.stop(ctx.currentTime + .25);
    vin = null; parado = 0; ajustarSom(true);
    if (tocava && v.paused && p.getVideoData().video_id === id) p.playVideo();
    return true;
  };
  // ----- scratch: toca o áudio em volta do ponto, para a frente ou ao contrário, na velocidade da mão -----
  let risco = null;
  const pegar = async (t) => {
    const eu = risco = { dir: 0, pos: 0, quando: 0 }, de = Math.max(0, t - 6), b = await trecho(de, 12).catch(() => null);
    if (!b || risco !== eu) return;
    if (ctx.state === "suspended") ctx.resume();
    const tras = new AudioBuffer({ length: b.length, numberOfChannels: b.numberOfChannels, sampleRate: b.sampleRate });
    for (let c = 0; c < b.numberOfChannels; c++) tras.copyToChannel(Float32Array.from(b.getChannelData(c)).reverse(), c);
    Object.assign(eu, { frente: b, tras, pos: t - de, quando: performance.now() });
  };
  const largar = (x) => { if (!x?.src) return; x.g.gain.cancelScheduledValues(0); x.g.gain.setTargetAtTime(0, ctx.currentTime, .006); x.src.stop(ctx.currentTime + .05); x.src = null; };
  const mover = (voltas) => {  // voltas por segundo, com sinal; o disco de verdade leva 1,8 s por volta
    const x = risco; if (!x?.frente) return;
    const v = document.querySelector("video"), agora = performance.now(), L = x.frente.duration, vel = Math.min(4, Math.abs(voltas) * 1.8), dir = vel < .04 ? x.dir : Math.sign(voltas);
    x.pos = (((x.pos + x.dir * (x.vel || 0) * (agora - x.quando) / 1000) % L) + L) % L; x.quando = agora; x.vel = vel;
    if (dir && (dir !== x.dir || !x.src)) {
      largar(x); x.dir = dir; x.src = ctx.createBufferSource(); x.g = ctx.createGain(); x.g.gain.value = 0;
      x.src.buffer = dir > 0 ? x.frente : x.tras; x.src.loop = true; x.src.connect(x.g).connect(filtros[0]); x.src.start(0, dir > 0 ? x.pos : L - x.pos);
    }
    if (!x.src) return;
    x.src.playbackRate.setTargetAtTime(Math.max(.02, vel), ctx.currentTime, .012);
    x.g.gain.setTargetAtTime((v?.muted ? 0 : v?.volume ?? 0) * nivel.alvo * Math.min(1, vel * 1.6), ctx.currentTime, .012);
  };
  const soltar = () => { largar(risco); risco = null; parado = 0; };
  // ----- chiado e agulha: feitos na hora, sem arquivo de som -----
  let chio = null, somChio = null, somAgulha = null;
  const estalos = (d, hz, porSegundo, forte) => {
    for (let k = d.length / hz * porSegundo; k-- > 0;) {
      const i = Math.floor(Math.random() * (d.length - hz * .01)), a = forte * (.15 + .85 * Math.random() ** 5) * (Math.random() < .5 ? -1 : 1), q = hz * (.0002 + .0009 * Math.random());
      for (let j = 0; j < q * 7; j++) d[i + j] += a * Math.exp(-j / q) * Math.cos(j / q * 1.7);
    }
  };
  const prepararChio = () => {
    const hz = ctx.sampleRate; somChio = ctx.createBuffer(1, hz * 14, hz); somAgulha = ctx.createBuffer(1, hz * .7, hz);
    const d = somChio.getChannelData(0), a = somAgulha.getChannelData(0); let b = 0;
    for (let i = 0; i < d.length; i++) d[i] = (b += (Math.random() * 2 - 1 - b) * .35) * .009;
    estalos(d, hz, 9, .11);
    for (let i = 0; i < a.length; i++) { const t = i / hz; a[i] = .34 * Math.sin(2 * Math.PI * 58 * t) * Math.exp(-t * 16) + (Math.random() * 2 - 1) * .05 * Math.exp(-t * 7); }
    estalos(a, hz, 40, .16);
  };
  const descerAgulha = (vol) => { const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = vol; s.buffer = somAgulha; s.connect(g).connect(ctx.destination); s.start(); };
  const chiar = (liga, vol) => {
    if (liga && !chio) { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = somChio; s.loop = true; g.gain.value = 0; s.connect(g).connect(ctx.destination); s.start(0, Math.random() * 13); chio = { s, g }; }
    if (!chio) return;
    if (!liga) { chio.g.gain.setTargetAtTime(0, ctx.currentTime, .06); chio.s.stop(ctx.currentTime + .4); chio = null; }
    else if (Math.abs((chio.vol ?? -1) - vol) > .002) { chio.vol = vol; chio.g.gain.setTargetAtTime(vol, ctx.currentTime, .1); }
  };
  const somDoVinil = (v) => {
    if (!ctx) return;
    const quer = A.v.chiado && A.v.vinil && !vin && !risco, vol = v.muted ? 0 : v.volume;
    if (quer && !somChio) prepararChio();
    if (quer && !v.paused && parado > 10) descerAgulha(vol);
    chiar(quer && !v.paused, vol);
  };
  window.djSom = { trecho, vinheta, pegar, mover, soltar, nivel: () => nivel?.alvo ?? 1 };

  // O YouTube prende a página por meio segundo ao carregar a próxima. O som roda à parte, então a cauda
  // tem de sair no instante em que ele troca a mídia: esperar a página voltar deixava um buraco mudo.
  let emendou = 0;
  const emendar = () => { if (ultimo.tocando && pronto?.id === ultimo.id) { emendou = performance.now(); cauda(ultimo); } };
  const M = HTMLMediaElement.prototype, fonteSrc = Object.getOwnPropertyDescriptor(M, "src"), carregar = M.load;
  const trocouMidia = (v) => { try { if (!emendou && v === document.querySelector("video") && !v.paused && v.readyState > 1 && performance.now() - ultimo.quando < 400) emendar(); } catch (e) { console.error("Mistura:", e); } };
  Object.defineProperty(M, "src", { ...fonteSrc, set(x) { trocouMidia(this); fonteSrc.set.call(this, x); } });
  M.load = function () { trocouMidia(this); return carregar.call(this); };

  // Ao pular, a cauda assume um instante antes do corte. Vale para o seu clique, para o DJ e para o fim da música.
  let repasse = false;
  addEventListener("click", (e) => {
    const b = e.target.closest?.("ytmusic-player-bar .next-button");
    if (!b || repasse || emendou || !nivel) return;
    emendar(); if (!emendou) return;
    e.stopImmediatePropagation(); e.preventDefault(); nivel.gain.setTargetAtTime(0, ctx.currentTime, .004);
    setTimeout(() => { repasse = true; b.click(); repasse = false; }, 30);
  }, true);

  const tick = () => {
    const p = mp(), v = document.querySelector("video"), id = p?.getVideoData?.()?.video_id;
    if (!v || !id) return;
    if (id !== ultimo.id && !emendou) emendar();  // o normal é já ter emendado, no começo do carregamento
    else if (id === ultimo.id && emendou && performance.now() - emendou > 1500) { calar(.2); emendou = 0; ajustarSom(true); }  // recarregou a mesma música, ou não havia próxima
    if (id !== ultimo.id) emendou = 0;
    const t = p.getCurrentTime(), d = p.getDuration();
    if (id !== ultimo.id) ajustarSom(true); else if (++voltas % 10 === 0) ajustarSom();  // acompanha o volume
    ultimo = { id, t, nivel: nivel?.alvo ?? 1, quando: performance.now(), vol: v.muted ? 0 : v.volume, tocando: !v.paused };
    somDoVinil(v);
    parado = v.paused ? parado + 1 : 0;
    if (parado > 20 && !window.djDisco?.estado()?.esperando) calar(.2);  // você pausou no meio da transição
    if (window.djTrecho?.passou(id, t) || v.paused || !(d > 30)) return;
    preparar(id, t, d);
    const falta = d - t, bar = document.querySelector("ytmusic-player-bar");
    if (falta <= A.v.fim && falta > Math.min(2, A.v.fim / 2) && avancei !== id && pronto?.id === id && pronto.fim > d - 1 && bar?.getAttribute("repeat-mode") !== "ONE" && bar?.repeatMode !== "ONE") {
      avancei = id; bar.querySelector(".next-button")?.click();
    }
  };
  window.__mistura = { vezes: 0, faixas, estado: () => ({ nivel: nivel?.gain.value, eq: filtros?.map((f) => f.gain.value),  pronto: pronto && [pronto.id, pronto.ini, pronto.fim], ctx: ctx?.state, buf: pronto?.buf, chio: !!chio, vin: !!vin, risco, saida: filtros?.[2] }) };
  setInterval(tick, 40);
  document.addEventListener("emptied", tick, true);
}
