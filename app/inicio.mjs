// Tela inicial como uma loja de discos. Roda dentro da página do YT Music.
// Os movimentos da rolagem são CSS puro (animation-timeline), então não gastam processador com a tela parada.
export function inicio() {
  if (window.__inicio || location.host !== "music.youtube.com") return;
  window.__inicio = true;
  const A = window.djAjustes;
  const el = (tag, id, pai, texto) => { const e = document.createElement(tag); if (id) e.id = id; if (texto) e.textContent = texto; pai?.append(e); return e; };
  el("style", "", document.head).textContent = `
    @property --casa-cor{syntax:"<color>";inherits:true;initial-value:#444}
    #casa-luz{position:fixed;inset:0;pointer-events:none;--casa-cor:#444;transition:--casa-cor 1.1s;background:radial-gradient(75% 90% at 62% 0%,color-mix(in srgb,var(--casa-cor) 46%,transparent),transparent 75%),radial-gradient(60% 60% at 15% 100%,color-mix(in srgb,var(--casa-cor) 16%,transparent),transparent 80%)}
    ytmusic-browse-response[data-casa] #background{display:none!important}
    ytmusic-browse-response[data-casa] .background-gradient{background:none!important;position:relative}
    [data-casa-fonte]{position:absolute!important;visibility:hidden!important;pointer-events:none!important}

    #casa{--l:clamp(200px,33vh,340px);position:relative;color:#fff;font-family:"Segoe UI Variable Display","Segoe UI",sans-serif;margin-bottom:12px}
    #casa-topo{display:flex;align-items:end;justify-content:space-between;gap:32px;padding:8px var(--borda,100px) 0}
    #casa h1{margin:0;font-size:clamp(30px,3.1vw,56px);font-weight:750;line-height:1.05;letter-spacing:-.03em;text-wrap:balance}
    #casa p{margin:10px 0 0;font-size:16px;line-height:1.45;color:#ffffffbd}
    #casa-acoes{display:flex;gap:10px;flex:none}
    #casa button{font:inherit;color:inherit;border:0;cursor:pointer}
    #casa :focus-visible{outline:2px solid #fff;outline-offset:3px}
    #casa-acoes button{border-radius:99px;padding:11px 22px;font-size:15px;font-weight:650;background:#ffffff1f}#casa-acoes button:hover{background:#ffffff33}
    #casa-acoes #casa-tocar{background:#fff;color:#111}#casa-acoes #casa-tocar:hover{background:#e6e6e6}#casa-acoes button:disabled{opacity:.65;cursor:default}
    #casa-discos{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;scrollbar-width:none;padding:44px calc(50% - var(--l)*.31) 30px;cursor:grab;
      animation:casa-some linear both;animation-timeline:view();animation-range:exit 10% exit 100%}
    #casa-discos::-webkit-scrollbar{display:none}
    #casa-discos.puxa{cursor:grabbing;scroll-snap-type:none}
    .casa-lugar{position:relative;flex:0 0 calc(var(--l)*.62);height:var(--l);scroll-snap-align:center;view-timeline:--lugar inline;animation:casa-frente linear both;animation-timeline:--lugar}
    #casa .casa-capa{position:absolute;left:calc(var(--l)*-.19);width:var(--l);height:var(--l);padding:0;background:none;animation:casa-vira linear both;animation-timeline:--lugar}
    .casa-capa img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;border-radius:5px;box-shadow:0 18px 40px #0009;-webkit-user-drag:none;user-select:none}
    .casa-capa i{position:absolute;inset:3%;border-radius:50%;translate:0 0;transition:translate .7s cubic-bezier(.3,.9,.3,1);background:radial-gradient(circle,#111 0 1.6%,#f3efe6 2% 17%,#0000 17.5%),conic-gradient(#fff0 6%,#ffffff40 12%,#fff0 18% 56%,#ffffff33 62%,#fff0 68%),repeating-radial-gradient(circle,color-mix(in srgb,var(--selo,#777) 62%,#000) 0 1.5px,color-mix(in srgb,var(--selo,#777) 82%,#000) 1.5px 3px)}
    .casa-lugar.meio .casa-capa i{translate:43% 0;animation:casa-gira 7s linear infinite}
    @keyframes casa-frente{0%{z-index:0}50%{z-index:20}100%{z-index:0}}
    @keyframes casa-vira{0%{transform:perspective(1100px) translateX(-34%) rotateY(-62deg) scale(.7)}39%{transform:perspective(1100px) translateX(34%) rotateY(-52deg) scale(.8)}50%{transform:perspective(1100px)}61%{transform:perspective(1100px) translateX(-34%) rotateY(52deg) scale(.8)}100%{transform:perspective(1100px) translateX(34%) rotateY(62deg) scale(.7)}}
    @keyframes casa-gira{to{rotate:1turn}}
    @keyframes casa-some{to{opacity:.15;scale:.86;translate:0 90px}}
    #casa-nome{display:flex;align-items:center;justify-content:center;gap:18px;min-height:40px}
    #casa-nome b{font-size:20px;font-weight:650;max-width:min(520px,50%);text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    #casa-nome button{width:40px;height:40px;border-radius:50%;background:none;font-size:0;display:grid;place-items:center}#casa-nome button:hover{background:#ffffff24}
    #casa-nome button::before{content:"";width:9px;height:9px;border:solid #fff;border-width:0 0 2.5px 2.5px;rotate:45deg;margin-left:4px}#casa-nome #casa-prox::before{rotate:225deg;margin:0 4px 0 0}

    [data-forma]{view-timeline:--estante block}
    [data-forma] #items>*{--i:0;animation:linear both;animation-timeline:--estante}
    [data-forma] #items>:nth-child(2){--i:1}[data-forma] #items>:nth-child(3){--i:2}[data-forma] #items>:nth-child(4){--i:3}[data-forma] #items>:nth-child(5){--i:4}[data-forma] #items>:nth-child(6){--i:5}[data-forma] #items>:nth-child(7){--i:6}
    [data-forma] #items>:nth-child(n+8){animation:none}
    [data-forma=pilha] #items>*{animation-name:casa-pilha;animation-range:entry 30% entry calc(100% + var(--mais,28%))}
    [data-forma=caixa] #items>*{animation-name:casa-caixa;transform-origin:0 50%;animation-range:entry calc(26% + var(--i)*8%) entry calc(66% + var(--mais,28%) + var(--i)*5%)}
    [data-parada] #items>*,[data-parada][data-forma=vinis] #items>*::before{animation:none!important}[data-parada][data-forma=vinis] #items>*::before{transform:translateY(-72px)}
    [data-forma] #items::-webkit-scrollbar{display:none!important}
    [data-forma]:last-child{--mais:0%}  /* a última não tem mais rolagem para terminar o movimento */
    [data-forma=lista] #items>*{animation-name:casa-lista;transform-origin:50% 0}
    [data-forma=lista] #items>:nth-child(n){--i:0}[data-forma=lista] #items>:nth-child(4n+2){--i:1}[data-forma=lista] #items>:nth-child(4n+3){--i:2}[data-forma=lista] #items>:nth-child(4n){--i:3}
    [data-forma=lista] #items>*{animation-range:entry calc(20% + var(--i)*12%) entry calc(55% + var(--i)*12%)}
    @keyframes casa-pilha{from{transform:translateX(calc(var(--i)*-94%)) rotate(calc(var(--i)*4deg - 9deg)) scale(.9)}}
    @keyframes casa-caixa{from{transform:perspective(900px) rotateY(-82deg);opacity:0}}
    @keyframes casa-lista{from{transform:perspective(700px) rotateX(-85deg);opacity:0}}
    /* folga em volta da prateleira, para nada ser cortado quando cresce */
    [data-forma] ytmusic-carousel{overflow:visible!important}
    [data-forma] #items{scrollbar-width:none!important;padding:14px!important;margin:-14px calc(var(--borda,100px) - 14px)!important}
    [data-forma=vinis] #items{padding-top:86px!important;margin-top:-8px!important}
    [data-forma=vinis] #items>*{isolation:isolate;position:relative;background:none!important}
    [data-forma=vinis] #items>*::before{content:"";position:absolute;z-index:-1;left:calc(50% - 100px);top:8px;width:200px;height:200px;border-radius:50%;
      background:radial-gradient(circle,#111 0 2%,#f3efe6 2.5% 17%,#0000 17.5%),conic-gradient(#fff0 6%,#ffffff40 12%,#fff0 18% 56%,#ffffff33 62%,#fff0 68%),repeating-radial-gradient(circle,color-mix(in srgb,var(--selo,#777) 62%,#000) 0 1.5px,color-mix(in srgb,var(--selo,#777) 82%,#000) 1.5px 3px);
      animation:casa-sobe linear both;animation-timeline:--estante;animation-range:entry calc(45% + var(--i)*6%) entry calc(68% + var(--mais,28%) + var(--i)*5%)}
    @keyframes casa-sobe{from{transform:none}to{transform:translateY(-72px) rotate(200deg)}}
    /* mouse em cima: usa scale e translate soltos, porque o transform já é da rolagem. A área do clique não se mexe, senão ficaria piscando */
    .casa-capa img{transition:scale .35s cubic-bezier(.2,.9,.3,1.2),translate .35s cubic-bezier(.2,.9,.3,1.2),box-shadow .35s}
    [data-forma] #items>*{transition:scale .3s cubic-bezier(.2,.9,.3,1.2)}
    [data-forma=vinis] #items>*::before{transition:translate .4s cubic-bezier(.2,.9,.3,1.2)}
    @media(hover:hover){
      #casa-discos:not(.puxa) .casa-lugar:has(.casa-capa:hover){z-index:21!important}
      #casa-discos:not(.puxa) .casa-capa:hover img{scale:1.08;translate:0 -6px;box-shadow:0 26px 54px #000c}
      #casa-discos:not(.puxa) .casa-lugar:not(.meio) .casa-capa:hover i{translate:24% -6px}
      #casa-discos:not(.puxa) .casa-lugar.meio .casa-capa:hover i{translate:52% 0}
      [data-forma]:not([data-forma=lista]) #items>:hover{scale:1.05}
      [data-forma=lista] #items>:hover{scale:1.02}
      [data-forma=vinis] #items>:hover::before{translate:0 -10px}
    }
    @media(max-width:1100px){#casa-topo{flex-direction:column;align-items:start;gap:16px}}
    @media(prefers-reduced-motion:reduce){#casa-discos,.casa-lugar.meio .casa-capa i,[data-forma] #items>*,[data-forma=vinis] #items>*::before{animation:none!important}#casa-luz,.casa-capa img,.casa-capa i,[data-forma] #items>*,[data-forma=vinis] #items>*::before{transition:none!important}}`;

  // ----- cor de cada capa -----
  const cores = new Map();
  const corDe = (src) => {
    if (!cores.has(src)) cores.set(src, new Promise((ok) => {
      const i = new Image(); i.crossOrigin = "anonymous";
      i.onload = () => ok(window.djCorDe?.(i) || "#555"); i.onerror = () => ok("#555"); i.src = src;
    }));
    return cores.get(src);
  };
  const luz = el("div", "casa-luz");
  let querida = "";
  const iluminar = async (src) => { if (!src || querida === src) return; querida = src; const c = await corDe(src); if (querida === src) luz.style.setProperty("--casa-cor", c); };

  // ----- topo -----
  const casa = el("div", "casa"), topo = el("div", "casa-topo", casa), dizer = el("div", "", topo), h1 = el("h1", "", dizer), linha = el("p", "", dizer);
  const acoes = el("div", "casa-acoes", topo), tocar = el("button", "casa-tocar", acoes), hist = el("button", "", acoes, "Histórico");
  const discos = el("div", "casa-discos", casa); discos.setAttribute("role", "group"); discos.setAttribute("aria-label", "Para ouvir de novo");
  const nome = el("div", "casa-nome", casa), ant = el("button", "casa-ant", nome, "Anterior"), titulo = el("b", "", nome), prox = el("button", "casa-prox", nome, "Próximo");
  hist.onclick = () => document.querySelector("[data-casa-fonte] yt-section-header-view-model button, [data-casa-fonte] yt-section-header-view-model a")?.click();
  tocar.onclick = async () => { tocar.disabled = true; tocar.textContent = "Montando a fila..."; await window.djPonte?.pedir("clima", "agora"); setTimeout(() => { tocar.disabled = false; saudar(); }, 25000); };
  let lido = 0;
  const saudar = async () => {
    lido = Date.now();
    const parte = ["madrugada", "manhã", "tarde", "noite"][Math.floor(new Date().getHours() / 6)];
    const r = await window.djPonte?.pedir("resumo"), [a, ...mais] = r?.artistas || [];
    h1.textContent = a ? `Sua ${parte} tem cara de ${a}` : { manhã: "Bom dia", tarde: "Boa tarde" }[parte] || "Boa noite";
    linha.textContent = [mais.length ? `Nesse horário você também vai de ${mais.join(" e ")}.` : "", r?.falta ? r.falta + (/[.?!]$/.test(r.falta) ? "" : ".") : ""].join(" ").trim() || "Escolha um disco para começar.";
    tocar.hidden = !a; if (!tocar.disabled) tocar.textContent = `Tocar meu som da ${parte}`;
    if (!r?.pronto) lido = Date.now() - 590000;  // o DJ ainda está ligando: tenta de novo em 10 s
  };

  // ----- capas para folhear -----
  let atual = -1, itens = [];
  const passo = () => discos.children[0]?.offsetWidth || 1;
  const ir = (i, suave = true) => discos.scrollTo({ left: i * passo(), behavior: suave ? "smooth" : "instant" });
  const marcar = () => {
    const i = Math.max(0, Math.min(itens.length - 1, Math.round(discos.scrollLeft / passo())));
    if (i === atual || !itens[i]) return;
    discos.children[atual]?.classList.remove("meio"); atual = i; discos.children[i].classList.add("meio");
    titulo.textContent = itens[i].nome; ant.disabled = i === 0; prox.disabled = i === itens.length - 1;
    if (noTopo()) iluminar(itens[i].src);
  };
  discos.addEventListener("scroll", marcar, { passive: true });
  ant.onclick = () => ir(atual - 1); prox.onclick = () => ir(atual + 1);
  discos.onkeydown = (e) => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); ir(atual + d); discos.children[atual + d]?.firstChild.focus({ preventScroll: true }); };
  let puxando = null, arrastou = false;
  discos.onpointerdown = (e) => { if (e.pointerType === "mouse" && e.button === 0) { puxando = { x: e.clientX, s: discos.scrollLeft }; arrastou = false; } };
  addEventListener("pointermove", (e) => {
    if (!puxando) return;
    const d = e.clientX - puxando.x;
    if (Math.abs(d) > 6) { arrastou = true; discos.classList.add("puxa"); }
    if (arrastou) discos.scrollLeft = puxando.s - d * 1.4;
  });
  addEventListener("pointerup", () => { if (!puxando) return; puxando = null; if (arrastou) { const alvo = atual; ir(alvo); setTimeout(() => { discos.classList.remove("puxa"); arrastou = false; }, 420); } });

  const montar = (novos, onde) => {
    itens = novos; atual = -1;
    discos.replaceChildren(...itens.map((it, i) => {
      const lugar = document.createElement("div"), b = el("button", "", lugar); lugar.className = "casa-lugar"; b.className = "casa-capa"; b.setAttribute("aria-label", "Tocar " + it.nome);
      el("i", "", b); const img = el("img", "", b); img.alt = ""; img.src = it.src; img.draggable = false;
      corDe(it.src).then((c) => b.style.setProperty("--selo", c));
      b.onclick = () => { if (arrastou) return (arrastou = false); i === atual ? it.abrir() : ir(i); };
      return lugar;
    }));
    requestAnimationFrame(() => { ir(onde ?? Math.min(4, itens.length >> 1), false); marcar(); });
  };
  const lerFonte = (estante) => {
    const vistos = new Set(), sabidas = new Map(itens.map((i) => [i.nome, i.src])), nomeDe = (x) => x.querySelector("h3")?.title || "";
    return [...estante.querySelectorAll("yt-lockup-view-model")].map((x) => ({
      src: x.querySelector("img")?.src || sabidas.get(nomeDe(x)) || "", nome: nomeDe(x),  // a imagem some e volta quando a janela muda
      // procura na hora: o app refaz os itens quando a janela muda de tamanho
      abrir() { [...document.querySelectorAll("[data-casa-fonte] yt-lockup-view-model")].find((y) => nomeDe(y) === this.nome)?.querySelector("a")?.click(); },
    })).filter((x) => /^https:/.test(x.src) && x.nome && !vistos.has(x.src) && vistos.add(x.src));
  };

  // ----- prateleiras -----
  const noTopo = () => (document.querySelector("ytmusic-app-layout")?.scrollTop || 0) < innerHeight * .45;
  const olho = new IntersectionObserver((v) => {
    for (const { isIntersecting, target: t } of v) if (isIntersecting) t === casa ? iluminar(itens[atual]?.src) : iluminar(t.querySelector("#items img[src^=https]")?.src);
  }, { rootMargin: "-55% 0px -35% 0px" });
  olho.observe(casa);
  const FORMAS = ["pilha", "vinis", "caixa"];
  const desfazer = () => {
    if (!casa.isConnected) return;
    document.querySelectorAll("[data-casa]").forEach((e) => e.removeAttribute("data-casa"));
    document.querySelectorAll("[data-casa-fonte]").forEach((e) => e.removeAttribute("data-casa-fonte"));
    document.querySelectorAll("[data-forma]").forEach((e) => { e.removeAttribute("data-forma"); olho.unobserve(e); });
    casa.remove(); luz.remove(); itens = [];
  };
  const vigiar = () => {
    const pag = document.querySelector("ytmusic-browse-response#browse-page");
    if (!A.v.inicio) return desfazer();
    if (location.pathname !== "/") { if (pag && !pag.hidden && !document.querySelector("ytmusic-player[player-page-open]")) desfazer(); return; }  // com o player aberto por cima, deixa como está
    const lista = pag?.querySelector("ytmusic-section-list-renderer > #contents"), fonte = lista?.firstElementChild;
    if (!fonte) return;
    const novos = lerFonte(fonte);
    if (fonte.tagName !== "YTMUSIC-GRID-CAROUSEL-SHELF") return desfazer();  // o filtro "Podcasts", por exemplo, traz outra página
    if (novos.length < 5) return fonte.querySelectorAll("yt-lockup-view-model").length < 5 ? desfazer() : undefined;  // ainda carregando
    if (lista.previousElementSibling !== casa || luz.parentElement !== pag) { lista.before(casa); pag.prepend(luz); pag.setAttribute("data-casa", ""); }
    fonte.setAttribute("data-casa-fonte", "");
    const nomes = (v) => v.map((x) => x.nome).sort().join("|");
    if (nomes(novos) !== nomes(itens)) { const onde = novos.findIndex((x) => x.nome === itens[atual]?.nome); montar(novos, onde < 0 ? undefined : onde); }
    const rolo = document.querySelector("ytmusic-app-layout"), chips = pag.querySelector("ytmusic-chip-cloud-renderer")?.getBoundingClientRect();
    const borda = chips?.width ? chips.left - casa.getBoundingClientRect().left + "px" : "100px";  // a margem do YT Music muda com a janela
    if (pag.style.getPropertyValue("--borda") !== borda) pag.style.setProperty("--borda", borda);
    let n = 0;
    for (const e of lista.children) {
      const primeiro = e.tagName === "YTMUSIC-CAROUSEL-SHELF-RENDERER" && e.querySelector("#items")?.firstElementChild;
      if (!primeiro) continue;
      const forma = primeiro.tagName === "YTMUSIC-TWO-ROW-ITEM-RENDERER" ? FORMAS[n++ % 3] : "lista";
      // já aparece quase inteira sem rolar (monitor alto): não teria como terminar o movimento
      const r = e.getBoundingClientRect(); e.toggleAttribute("data-parada", r.top + rolo.scrollTop + r.height * .6 < innerHeight - 72);
      if (e.dataset.forma !== forma) { e.dataset.forma = forma; olho.observe(e); }
      if (forma === "vinis") for (const it of [...e.querySelectorAll("#items > *")].slice(0, 10)) {
        const src = it.querySelector("img[src^=https]")?.src;
        if (src && it.dataset.selo !== src) { it.dataset.selo = src; corDe(src).then((c) => it.style.setProperty("--selo", c)); }
      }
    }
    if (Date.now() - lido > 600000) saudar();
  };
  addEventListener("dj-ajuste", vigiar); document.addEventListener("yt-navigate-finish", vigiar);
  setInterval(() => { if (!document.hidden) requestIdleCallback(vigiar, { timeout: 900 }); }, 600); vigiar();
}
