// Roda dentro da página do YT Music: guarda os ajustes e mostra a janelinha "Aparência".

// Precisa rodar antes das outras partes.
export function ajustes() {
  if (window.djAjustes || location.host !== "music.youtube.com") return;
  const velho = (k) => localStorage.getItem("dj-" + k);
  const padrao = { fundo: "preto", cor: "capa", barra: "ritmo", vinil: true, estilo: "fosco", giro: 8, letra: true, troca: true, fim: 6, pulo: true, nivelar: true, eq: "natural", mini: false, letraMini: true, inicio: true, chiado: true, kit: true, disco: {}, adesivos: [] };
  let salvo = { vinil: velho("vinil") !== "0", letra: velho("letra") !== "0", estilo: velho("estilo") || "fosco" };
  try { salvo = JSON.parse(velho("ajustes")) || salvo; } catch { /* arquivo de ajustes ruim: volta ao padrão */ }
  const v = { ...padrao };
  for (const k in padrao) if (salvo[k] !== null && typeof salvo[k] === typeof padrao[k] && Array.isArray(salvo[k]) === Array.isArray(padrao[k])) v[k] = salvo[k];
  // fundo, superfície, destaque, destaque ao passar o mouse
  const FUNDOS = { preto: ["#000", "#121212", "#1f1f1f", "#2a2a2a"], cafe: ["#140d09", "#1f1510", "#2d201a", "#3a2a22"], neon: ["#0a0518", "#140b2a", "#21143f", "#2e1d55"],
    mar: ["#04141b", "#0a2029", "#12303c", "#1a3f4e"], cinema: ["color-mix(in srgb,var(--dj-cor,#888) 10%,#08080a)", "color-mix(in srgb,var(--dj-cor,#888) 15%,#101013)", "color-mix(in srgb,var(--dj-cor,#888) 20%,#1a1a1e)", "color-mix(in srgb,var(--dj-cor,#888) 26%,#26262b)"], grafite: ["#1a1b1d", "#232427", "#2f3135", "#3b3d42"],
    capa: ["color-mix(in srgb,var(--dj-cor,#1ed760) 9%,#060606)", "color-mix(in srgb,var(--dj-cor,#1ed760) 14%,#0e0e0e)", "color-mix(in srgb,var(--dj-cor,#1ed760) 20%,#181818)", "color-mix(in srgb,var(--dj-cor,#1ed760) 26%,#222)"] };
  const pintarFundo = () => (FUNDOS[v.fundo] || FUNDOS.preto).forEach((c, i) => document.documentElement?.style.setProperty(["--dj-fundo", "--dj-base", "--dj-alto", "--dj-topo"][i], c));
  addEventListener("dj-ajuste", pintarFundo); pintarFundo();
  window.djAjustes = {
    v, padrao, FUNDOS,
    mudar(novos) {
      Object.assign(v, novos);
      localStorage.setItem("dj-ajustes", JSON.stringify(v));
      dispatchEvent(new CustomEvent("dj-ajuste", { detail: Object.keys(novos) }));
    },
  };
}

export function aparencia() {
  if (window.djAparencia || location.host !== "music.youtube.com") return;
  const A = window.djAjustes, NS = "http://www.w3.org/2000/svg";
  const el = (tag, at = {}, ...filhos) => {
    const e = document.createElement(tag);
    for (const k in at) k === "class" ? (e.className = at[k]) : k.startsWith("on") ? (e[k] = at[k]) : e.setAttribute(k, at[k]);
    e.append(...filhos); return e;
  };
  const svg = (vb, ...caminhos) => {
    const s = document.createElementNS(NS, "svg"); s.setAttribute("viewBox", vb); s.setAttribute("aria-hidden", "true");
    for (const d of caminhos) { const p = document.createElementNS(NS, "path"); p.setAttribute("d", d); s.append(p); }
    return s;
  };
  document.head.append(el("style", {}, `
    #ap{position:fixed;right:20px;width:392px;max-width:calc(100vw - 40px);box-sizing:border-box;z-index:4;display:none;flex-direction:column;background:var(--dj-base,#181818);color:#fff;border-radius:16px;box-shadow:0 24px 70px #000c,0 0 0 1px #ffffff14;font:400 14px/1.4 "Segoe UI Variable Text","Segoe UI",sans-serif;color-scheme:dark;overflow:hidden}
    #ap.on{display:flex}
    #ap header{display:flex;align-items:center;justify-content:space-between;padding:16px 12px 12px 22px}
    #ap h2{margin:0;font:700 20px/1.2 "Segoe UI Variable Display","Segoe UI",sans-serif}
    #ap .corpo{overflow-y:auto;padding:0 22px 20px;scrollbar-width:thin;scrollbar-color:#555 transparent}
    #ap section{padding:16px 0;border-top:1px solid #ffffff12}#ap section:first-child{border:0;padding-top:4px}
    #ap h3{margin:0 0 12px;font-weight:650;font-size:15px}
    #ap .dica{color:#b3b3b3;font-size:13px;margin:8px 0 0}
    #ap button{font:inherit;color:inherit;cursor:pointer}
    #ap .x{border:0;background:none;width:36px;height:36px;border-radius:50%;display:grid;place-items:center}#ap .x:hover{background:#ffffff1a}
    #ap .x svg{width:18px;stroke:currentColor;stroke-width:2;stroke-linecap:round}
    #ap input[type=radio]{position:absolute;opacity:0;pointer-events:none}
    #ap :is(button,input):focus-visible,#ap label:has(:focus-visible){outline:2px solid #fff;outline-offset:2px}
    #ap .cores{display:flex;gap:10px;flex-wrap:wrap}
    #ap .cor{position:relative;width:32px;height:32px;border-radius:50%;cursor:pointer;background:var(--c) center/cover;box-shadow:inset 0 0 0 1px #ffffff26}
    #ap .cor:has(:checked){box-shadow:0 0 0 3px #181818,0 0 0 5px #fff}
    #ap .cor input[type=color]{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer}
    #ap .cartoes{display:grid;grid-template-columns:repeat(var(--n),1fr);gap:8px}
    #ap .cartao{position:relative;display:flex;flex-direction:column;align-items:center;gap:8px;padding:12px 6px 10px;border-radius:10px;background:#242424;font-size:13px;color:#c8c8c8;cursor:pointer;text-align:center}
    #ap .cartao:hover{background:#2d2d2d}
    #ap .cartao:has(:checked){background:#333;color:#fff;box-shadow:inset 0 0 0 2px var(--dj-cor,#1ed760)}
    #ap .cartao svg{width:84px;height:20px;fill:none;stroke:var(--dj-cor,#1ed760);stroke-width:2.6;stroke-linecap:round}
    #ap .toca{width:52px;height:52px;border-radius:9px;display:grid;place-items:center;background:var(--b)}
    #ap .toca::before{content:"";width:40px;height:40px;border-radius:50%;background:radial-gradient(circle,#ddd 0 5%,var(--dj-cor,#1ed760) 6% 34%,#0b0b0b 35% 48%,#222 49% 51%,#0b0b0b 52% 64%,#222 65% 67%,#0b0b0b 68%)}
    #ap .tema{align-items:stretch;padding:7px 7px 9px;gap:7px}
    #ap .tema .amostra{height:46px;border-radius:7px;background:var(--b);box-shadow:inset 0 0 0 1px #ffffff1a;display:flex;align-items:center;justify-content:center;gap:7px}
    #ap .tema .amostra::before{content:"";width:24px;height:24px;border-radius:50%;background:radial-gradient(circle,var(--c) 0 38%,#0a0a0a 40%)}
    #ap .tema .amostra::after{content:"";width:30px;height:4px;border-radius:4px;background:var(--c)}
    #ap .cinema{grid-column:1/-1}#ap .cinema .amostra{height:58px;background:radial-gradient(60% 130% at 20% 20%,#ff7a4d,transparent),radial-gradient(60% 130% at 85% 80%,#5a4bff,transparent),radial-gradient(50% 110% at 60% 10%,#ff4d8d,transparent),#1a1024}
    #ap .linha{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:7px 0;cursor:pointer}
    #ap .linha small{display:block;color:#b3b3b3;font-size:12.5px}
    #ap .chave{appearance:none;flex:none;width:42px;height:24px;margin:0;border-radius:99px;background:#535353;position:relative;cursor:pointer;transition:background .2s}
    #ap .chave::after{content:"";position:absolute;left:3px;top:3px;width:18px;height:18px;border-radius:50%;background:#fff;transition:translate .2s}
    #ap .chave:checked{background:var(--dj-cor,#1ed760)}#ap .chave:checked::after{translate:18px 0;background:#111}
    #ap .seg{display:flex;background:#242424;border-radius:10px;padding:3px;margin-top:4px}
    #ap .seg label{position:relative;flex:1;text-align:center;padding:7px 4px;border-radius:8px;font-size:13px;color:#c8c8c8;cursor:pointer}
    #ap .seg label:has(:checked){background:#444;color:#fff}
    #ap .mix{width:100%;height:74px;display:block;margin:2px 0 6px;border-radius:10px;background:#242424}
    #ap .mix path{stroke:none}#ap .mix path:nth-child(1){fill:#ffffff40}#ap .mix path:nth-child(2){fill:var(--dj-cor,#1ed760);opacity:.75}
    #ap input[type=range]{width:100%;margin:6px 0 2px;accent-color:var(--dj-cor,#1ed760);cursor:pointer}
    #ap .rot{display:flex;justify-content:space-between}#ap output{font-variant-numeric:tabular-nums;color:#fff;font-weight:600}
    #ap .volta{width:100%;border:0;border-radius:99px;padding:10px;background:#2d2d2d;font-weight:600;margin-top:4px}#ap .volta:hover{background:#3a3a3a}
    @media(prefers-reduced-motion:reduce){#ap *{transition:none!important;animation:none!important}}`));

  const redesenhar = [];  // cada controle sabe se atualizar a partir dos ajustes
  const opcao = (k, valor, classe, nome, ...dentro) => {
    const i = el("input", { type: "radio", name: "ap-" + k, "aria-label": nome, onchange: () => window.djSuave(() => A.mudar({ [k]: valor })) });
    redesenhar.push(() => { i.checked = A.v[k] === valor; });
    return el("label", { class: classe, title: nome }, i, ...dentro);
  };
  const chave = (k, nome, dica) => {
    const i = el("input", { type: "checkbox", role: "switch", class: "chave", onchange: () => A.mudar({ [k]: i.checked }) });
    redesenhar.push(() => { i.checked = A.v[k]; });
    return el("label", { class: "linha" }, el("span", {}, nome, ...(dica ? [el("small", {}, dica)] : [])), i);
  };
  const grupo = (nome, classe, n, ...f) => { const g = el("div", { class: classe, role: "radiogroup", "aria-label": nome }, ...f); g.style.setProperty("--n", n); return g; };
  const secao = (nome, ...f) => el("section", {}, el("h3", {}, nome), ...f);

  // temas: cada um é só um conjunto de ajustes, então dá para escolher um e mudar o que quiser depois
  const TEMAS = { Cinema: { fundo: "cinema", cor: "capa", barra: "ritmo", vinil: true, estilo: "vidro" }, Clássico: { fundo: "preto", cor: "capa", barra: "ritmo", vinil: true, estilo: "fosco" }, Camaleão: { fundo: "capa", cor: "capa", barra: "ritmo", vinil: true, estilo: "capa" },
    Cafeteria: { fundo: "cafe", cor: "#e8a869", barra: "calma", vinil: true, estilo: "madeira" }, Neon: { fundo: "neon", cor: "#ff5fd2", barra: "ritmo", vinil: true, estilo: "capa" },
    "Fundo do mar": { fundo: "mar", cor: "#5fd4e6", barra: "calma", vinil: true, estilo: "fosco" }, Minimalista: { fundo: "grafite", cor: "#f2f2f2", barra: "reta", vinil: false } };
  const temas = Object.entries(TEMAS).map(([nome, t]) => {
    const i = el("input", { type: "radio", name: "ap-tema", "aria-label": nome, onchange: () => window.djSuave(() => A.mudar(t)) }), am = el("span", { class: "amostra" });
    am.style.setProperty("--b", A.FUNDOS[t.fundo][1]); am.style.setProperty("--c", t.cor === "capa" ? "var(--dj-cor,#1ed760)" : t.cor);
    redesenhar.push(() => { i.checked = Object.keys(t).every((k) => A.v[k] === t[k]); });
    return el("label", { class: "cartao tema" + (nome === "Cinema" ? " cinema" : ""), title: nome }, i, am, nome);
  });

  // cor
  const daCapa = opcao("cor", "capa", "cor", "Cor da capa do álbum");
  const cores = [["#1ed760", "Verde"], ["#5aa9ff", "Azul"], ["#a98bff", "Roxo"], ["#ff6fae", "Rosa"], ["#ff8a3d", "Laranja"], ["#f2f2f2", "Branco"]];
  const livre = el("input", { type: "color", "aria-label": "Escolher outra cor", oninput: () => A.mudar({ cor: livre.value }) });
  const marca = el("input", { type: "radio", tabindex: "-1", "aria-hidden": "true" });
  const outra = el("label", { class: "cor", title: "Escolher outra cor" }, marca, livre);
  const dicaCor = el("p", { class: "dica" });
  redesenhar.push(() => {
    const propria = A.v.cor !== "capa" && !cores.some(([c]) => c === A.v.cor);
    marca.checked = propria; if (propria) livre.value = A.v.cor;
    outra.style.setProperty("--c", "conic-gradient(#f55,#fd5,#5d5,#5df,#55f,#f5f,#f55)");
    const capa = navigator.mediaSession.metadata?.artwork?.at(-1)?.src;
    daCapa.style.setProperty("--c", capa ? `url(${JSON.stringify(capa)})` : "#444");
    dicaCor.textContent = A.v.cor === "capa" ? "Muda sozinha, seguindo a capa de cada música." : "Fica sempre nessa cor.";
  });

  // transição
  const mix = svg("0 0 300 74", "", ""), valor = el("output"), dicaFim = el("p", { class: "dica" });
  const fim = el("input", { type: "range", min: 0, max: 12, step: 1, "aria-label": "Segundos de sobreposição", oninput: () => A.mudar({ fim: +fim.value }) });
  mix.setAttribute("class", "mix");
  redesenhar.push(() => {
    const s = A.v.fim, m = s * 9, a = 150 - m, b = 150 + m, n = s ? 0 : 4;
    fim.value = s; valor.textContent = s ? s + " s" : "Desligada";
    mix.children[0].setAttribute("d", `M0 64V16H${a - n}C${150 - n} 16 ${b - n - m * .5} 40 ${b - n} 64Z`);
    mix.children[1].setAttribute("d", `M300 64V16H${b + n}C${150 + n} 16 ${a + n + m * .5} 40 ${a + n} 64Z`);
    dicaFim.textContent = s ? "A música que acaba some por cima da que começa." : "Uma abaixa, depois a outra sobe, sem se misturar.";
  });

  const SONS = { natural: ["Natural", "O som original, sem mexer em nada."], graves: ["Graves", "Mais peso no baixo e na batida."],
    voz: ["Voz", "Destaca quem canta."], brilho: ["Brilho", "Mais detalhe em pratos e cordas."] };
  const dicaSom = el("p", { class: "dica" });
  redesenhar.push(() => { dicaSom.textContent = SONS[A.v.eq]?.[1] || ""; });

  const estilos = { fosco: ["Preto fosco", "linear-gradient(160deg,#3a3a3a,#1b1b1b)"], madeira: ["Madeira", "linear-gradient(#7a4c2f,#46281a)"],
    claro: ["Branco", "linear-gradient(160deg,#f4f2ee,#cfccc6)"], capa: ["Capa", "color-mix(in srgb,var(--dj-cor,#1ed760) 45%,#111)"], vidro: ["Vidro", "linear-gradient(150deg,#ffffff4d,#ffffff14 50%,#ffffff2b)"] };
  let antes = null;
  const volta = el("button", { class: "volta", onclick: () => {
    if (antes) { A.mudar(antes); antes = null; } else { const guardado = { ...A.v }; A.mudar({ ...A.padrao, mini: A.v.mini }); antes = guardado; }
    volta.textContent = antes ? "Desfazer" : "Voltar ao padrão";
  } }, "Voltar ao padrão");

  const painel = el("aside", { id: "ap", "aria-label": "Aparência", onkeydown: (e) => { if (e.key === "Escape") abrir(false); e.stopPropagation(); } },
    el("header", {}, el("h2", {}, "Aparência"), el("button", { class: "x", "aria-label": "Fechar", onclick: () => abrir(false) }, svg("0 0 18 18", "M3 3l12 12M15 3L3 15"))),
    el("div", { class: "corpo" },
      secao("Temas", grupo("Temas", "cartoes", 3, ...temas), el("p", { class: "dica" }, "Muda tudo de uma vez. Depois ajuste o que quiser abaixo.")),
      secao("Tela inicial", chave("inicio", "Loja de discos", "Capas para folhear e prateleiras que se mexem quando você rola.")),
      secao("Cor", grupo("Cor", "cores", 1, daCapa, ...cores.map(([c, n]) => { const o = opcao("cor", c, "cor", n); o.style.setProperty("--c", c); return o; }), outra), dicaCor),
      secao("Barra da música", grupo("Barra da música", "cartoes", 3,
        opcao("barra", "ritmo", "cartao", "No ritmo", svg("0 0 84 20", "M2 10q5-6 10 0t10 0q5-20 10 0t10 0q5-20 10 0t10 0q5-8 10 0t10 0"), "No ritmo"),
        opcao("barra", "calma", "cartao", "Onda calma", svg("0 0 84 20", "M2 10q10-9 20 0t20 0t20 0t20 0"), "Onda calma"),
        opcao("barra", "reta", "cartao", "Reta", svg("0 0 84 20", "M2 10H82"), "Reta"))),
      secao("Vinil", chave("vinil", "Mostrar o vinil no lugar da capa"),
        grupo("Estilo do vinil", "cartoes", 5, ...Object.entries(estilos).map(([k, [n, b]]) => { const t = el("span", { class: "toca" }); t.style.setProperty("--b", b); return opcao("estilo", k, "cartao", n, t, n); })),
        el("div", { class: "rot", style: "margin-top:14px" }, "Velocidade do giro"),
        grupo("Velocidade do giro", "seg", 3, opcao("giro", 14, "", "Devagar", "Devagar"), opcao("giro", 8, "", "Normal", "Normal"), opcao("giro", 1.8, "", "Real (33 rpm)", "Real (33 rpm)")),
        chave("troca", "Animar a troca de disco"), chave("chiado", "Chiado do vinil", "Estalinhos bem baixos e o som da agulha descendo."),
        el("button", { class: "volta", style: "margin-top:12px", onclick: () => { abrir(false); window.djMenu?.conquistas(); } }, "Adesivos e cores de disco"), el("p", { class: "dica" }, "Você ganha com as conquistas, na Estante.")),
      secao("Passagem entre músicas", el("div", { class: "rot" }, "Sobreposição no fim", valor), fim, mix, dicaFim, chave("pulo", "Suavizar também quando eu pulo")),
      secao("Som", grupo("Som", "seg", 4, ...Object.entries(SONS).map(([k, [n]]) => opcao("eq", k, "", n, n))), dicaSom,
        chave("nivelar", "Mesmo volume em todas", "Música baixa sobe, música estourada desce.")),
      secao("Jogo", el("button", { class: "volta", onclick: () => window.djKit?.abrir() }, "Kit de MVP do CS2"), el("p", { class: "dica" }, "Escolha 10 segundos de uma música para tocar quando você for MVP."),
        el("button", { class: "volta", style: "margin-top:12px", onclick: () => window.djCartao?.abrir("jogo") }, "Cartão da última partida")),
      secao("Mini player", chave("mini", "Mostrar o mini player", "Janelinha por cima dos outros programas. Também tem um botão na barra de baixo."), chave("letraMini", "Letra no mini player", "Mostra a frase que está sendo cantada.")),
      secao("Versão", el("button", { class: "volta", onclick: () => window.djNovidade?.abrir(true) }, "Procurar atualização")),
      volta));
  document.body.append(painel);

  const atualizar = () => redesenhar.forEach((f) => f());
  const medir = () => {
    const topo = document.querySelector("ytmusic-nav-bar")?.getBoundingClientRect().bottom ?? 64;
    const b = document.querySelector("ytmusic-player-bar")?.getBoundingClientRect();
    painel.style.top = topo + 4 + "px"; painel.style.bottom = innerHeight - (b?.height && b.top < innerHeight ? b.top : innerHeight) + 14 + "px";
  };
  const abrir = (sim) => {
    if (sim) {  // abre o player, para ver as mudanças no vinil na hora
      const p = document.querySelector("ytmusic-player");
      if (navigator.mediaSession.metadata && p && !p.hasAttribute("player-page-open")) document.querySelector("ytmusic-player-bar .toggle-player-page-button")?.click();
      medir(); atualizar();
    }
    painel.classList.toggle("on", sim);
    document.querySelectorAll(".ap-item").forEach((b) => b.classList.toggle("on", sim));
    if (sim) painel.querySelector(".x").focus({ preventScroll: true });
  };
  window.djAparencia = { alternar: () => abrir(!painel.classList.contains("on")), aberta: () => painel.classList.contains("on") };
  addEventListener("dj-ajuste", () => { if (antes) { antes = null; volta.textContent = "Voltar ao padrão"; } atualizar(); });
  addEventListener("resize", medir);
  document.addEventListener("dj-capa", () => { if (window.djAparencia.aberta()) atualizar(); });
}
