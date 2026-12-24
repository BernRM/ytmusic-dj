// Cartão da letra: escolhe um trecho e salva uma imagem. Roda dentro da página do YT Music.
export function cartao() {
  if (window.djCartao || location.host !== "music.youtube.com") return;
  const el = (tag, id, pai, texto) => { const e = document.createElement(tag); if (id) e.id = id; if (texto) e.textContent = texto; pai?.append(e); return e; };
  el("style", "", document.head).textContent = `
    #ct{border:0;padding:0;border-radius:18px;width:min(940px,94vw);height:min(720px,90vh);background:var(--dj-base,#181818);color:#fff;font:400 15px/1.4 "Segoe UI Variable Text","Segoe UI",sans-serif;box-shadow:0 30px 90px #000c;overflow:hidden}
    #ct:focus{outline:none!important}
    #ct::backdrop{background:#000a}
    #ct[open]{display:grid;grid-template-columns:minmax(0,1fr) auto}
    #ct.jogo{width:fit-content;margin:auto}#ct.jogo[open]{grid-template-columns:auto}#ct.jogo #ct-lado{display:none}
    #ct-lado{display:flex;flex-direction:column;min-height:0;padding:24px 12px 0 26px}
    #ct h2{margin:0;font:700 22px/1.2 "Segoe UI Variable Display","Segoe UI",sans-serif}#ct p{margin:6px 0 14px;color:#b9b9b9}
    #ct-linhas{flex:1;overflow-y:auto;scrollbar-width:thin;scrollbar-color:#666 transparent;padding:0 8px 24px 0}
    #ct button{font:inherit;color:inherit;border:0;background:none;cursor:pointer}#ct :focus-visible{outline:2px solid #fff;outline-offset:-2px}
    #ct-linhas button{display:block;width:100%;text-align:left;padding:7px 12px;border-radius:7px;font-size:17px;font-weight:600;color:#ffffff9c}
    #ct-linhas button:hover{background:#ffffff12}#ct-linhas button.on{background:var(--dj-cor,#1ed760);color:#111;border-radius:0}
    #ct-ver{display:flex;flex-direction:column;gap:14px;align-items:center;justify-content:center;padding:24px;background:#0004}
    #ct canvas{height:min(480px,58vh);aspect-ratio:4/5;border-radius:10px;box-shadow:0 14px 40px #0008}
    #ct-tons,#ct-acoes{display:flex;gap:10px}
    #ct-tons button{width:30px;height:30px;border-radius:50%;background:var(--c);box-shadow:inset 0 0 0 1px #ffffff40}#ct-tons button[aria-pressed=true]{outline:2px solid #fff;outline-offset:3px}
    #ct-acoes button{border-radius:99px;padding:10px 20px;font-weight:650;background:#ffffff1f}#ct-acoes button:hover{background:#ffffff33}
    #ct-acoes #ct-salvar{background:var(--dj-cor,#1ed760);color:#111}#ct-acoes button:disabled{opacity:.5;cursor:default}`;
  const d = el("dialog", "ct", document.body); d.setAttribute("aria-labelledby", "ct-t");
  const lado = el("div", "ct-lado", d); el("h2", "ct-t", lado, "Cartão da letra"); const dica = el("p", "", lado), linhas = el("div", "ct-linhas", lado);
  const ver = el("div", "ct-ver", d), tela = el("canvas", "", ver), tons = el("div", "ct-tons", ver), acoes = el("div", "ct-acoes", ver);
  const salvar = el("button", "ct-salvar", acoes, "Salvar imagem"), copiar = el("button", "", acoes, "Copiar"), sair = el("button", "", acoes, "Fechar");
  tela.width = 1080; tela.height = 1350; tela.setAttribute("role", "img"); tela.setAttribute("aria-label", "Prévia do cartão");
  const MAX = 5, F = '"Segoe UI Variable Display","Segoe UI",sans-serif';
  let L = null, de = 0, ate = 0, foto = null, matiz = "#1ed760", tom = 0, pedido = 0, J = null;  // J: partida, quando o cartão é do jogo
  // fundo, texto, apagado
  const TONS = () => [[`hsl(from ${matiz} h calc(s*.75) 24)`, "#fff", "#ffffffb8"], [`hsl(from ${matiz} h s 72)`, "#141414", "#141414b8"], ["#101010", "#fff", "#ffffffa8"], ["#f1f1ef", "#141414", "#141414a8"]];

  const quebrar = (x, texto, larg) => {
    const saida = [""];
    // japonês e chinês não têm espaço: ali dá para quebrar em qualquer letra
    for (const p of texto.match(/\s+|[\u3000-\u9fff\uff00-\uffef]|[^\s\u3000-\u9fff\uff00-\uffef]+/g) || []) { const t = saida.at(-1) + p; if (x.measureText(t).width > larg && saida.at(-1)) saida.push(p.trim()); else saida[saida.length - 1] = t; }
    return saida;
  };
  const curto = (x, s, larg) => { if (x.measureText(s).width <= larg) return s; while (s && x.measureText(s + "…").width > larg) s = s.slice(0, -1); return s.trimEnd() + "…"; };
  // cada volta do disco é um round, de fora para dentro: colorida se você ganhou, apagada se perdeu
  const pintarJogo = () => {
    const x = tela.getContext("2d"), [f, t, a] = TONS()[tom], claro = tom === 1, cx = 540, cy = 705, R0 = 372, R1 = 138, passo = Math.min(20, (R0 - R1) / J.rounds.length), s = J.stats, m = J.musicas[J.sorte];
    x.fillStyle = f; x.fillRect(0, 0, 1080, 1350); x.textBaseline = "alphabetic";
    x.fillStyle = t; x.font = `750 96px ${F}`; x.fillText(J.meu > J.deles ? "Vitória" : J.meu < J.deles ? "Derrota" : "Empate", 76, 164);
    x.fillStyle = a; x.font = `500 34px ${F}`; x.fillText(curto(x, [J.mapa, new Date(J.quando * 1000).toLocaleDateString("pt-BR", { day: "numeric", month: "long" })].filter(Boolean).join(", "), 480), 80, 222);
    x.textAlign = "right"; x.fillStyle = t; x.font = `800 170px ${F}`; x.fillText(`${J.meu}–${J.deles}`, 1004, 222); x.textAlign = "left";
    x.beginPath(); x.arc(cx, cy, R0 + 14, 0, 7); x.fillStyle = "#0b0b0b"; x.fill();
    J.rounds.forEach(([g], i) => { x.beginPath(); x.arc(cx, cy, R0 - passo * (i + .5), 0, 7); x.lineWidth = passo - Math.min(4, passo * .3); x.strokeStyle = g ? (claro ? "#fff" : `hsl(from ${matiz} h s 62)`) : "#2b2b2b"; x.stroke(); });
    x.save(); x.beginPath(); x.arc(cx, cy, R1 - 10, 0, 7); x.fillStyle = matiz; x.fill(); x.clip(); if (foto) x.drawImage(foto, ...recorte(), cx - 128, cy - 128, 256, 256); x.restore();
    x.beginPath(); x.arc(cx, cy, 10, 0, 7); x.fillStyle = "#ddd"; x.fill();
    x.fillStyle = a; x.font = `500 28px ${F}`; x.textAlign = "center"; x.fillText("Cada volta é um round. As que você ganhou acendem.", cx, 1138); x.textAlign = "left";
    const nums = [["kills", "abates"], ["deaths", "mortes"], ["assists", "assist."], ["mvps", s.mvps === 1 ? "MVP" : "MVPs"]].filter(([k]) => k in s), larg = m ? 112 : 232;
    let fim = 1004;
    for (const [k, nome] of nums.toReversed()) { x.textAlign = "right"; x.fillStyle = t; x.font = `750 54px ${F}`; x.fillText(s[k], fim, 1236); x.fillStyle = a; x.font = `500 26px ${F}`; x.fillText(nome, fim, 1276); fim -= larg; }
    x.textAlign = "left"; if (!m) return;
    x.fillStyle = t; x.font = `700 40px ${F}`; x.fillText(curto(x, m.t, fim - 76), 76, 1230);
    x.fillStyle = a; x.font = `500 28px ${F}`; x.fillText(curto(x, `deu sorte: ${m.g} de ${m.n} rounds`, fim - 76), 76, 1276);
  };
  const pintar = () => {
    if (J) return pintarJogo();
    if (!L) return;
    const x = tela.getContext("2d"), [f, t, a] = TONS()[tom];
    x.fillStyle = f; x.fillRect(0, 0, 1080, 1350);
    // disco no canto de baixo, meio para fora
    x.save(); x.translate(905, 1200);
    for (let r = 300; r > 104; r -= 7) { x.beginPath(); x.arc(0, 0, r, 0, 7); x.fillStyle = (r / 7 | 0) % 2 ? "#0b0b0b" : "#1c1c1c"; x.fill(); }
    x.beginPath(); x.arc(0, 0, 104, 0, 7); x.fillStyle = matiz; x.fill(); x.clip(); if (foto) x.drawImage(foto, ...recorte(), -104, -104, 208, 208); x.restore();
    x.beginPath(); x.arc(905, 1200, 9, 0, 7); x.fillStyle = "#ddd"; x.fill();
    x.fillStyle = a; x.fillStyle = "#333"; x.save(); x.beginPath(); x.roundRect(80, 80, 132, 132, 12); x.fill(); x.clip(); if (foto) x.drawImage(foto, ...recorte(), 80, 80, 132, 132); x.restore();
    x.textBaseline = "alphabetic"; x.fillStyle = t; x.font = `700 40px ${F}`; x.fillText(curto(x, L.titulo, 750), 240, 142);
    x.fillStyle = a; x.font = `500 32px ${F}`; x.fillText(curto(x, L.artista, 750), 240, 190);
    const texto = L.linhas.slice(de, ate + 1).map((l) => l.x);
    let tam = 92, feitas;
    do { x.font = `750 ${tam}px ${F}`; feitas = texto.flatMap((s) => quebrar(x, s, 920)); tam -= 4; } while (tam > 36 && (feitas.length * (tam + 4) * 1.2 > 600 || feitas.some((s) => x.measureText(s).width > 920)));
    tam += 4; x.fillStyle = t; feitas.forEach((s, i) => x.fillText(s, 80, 320 + tam * .85 + i * tam * 1.2));
  };
  const recorte = () => { const m = Math.min(foto.width, foto.height) * (foto.width > foto.height * 1.2 ? .75 : 1); return [(foto.width - m) / 2, (foto.height - m) / 2, m, m]; };
  const marcar = () => { [...linhas.children].forEach((b, i) => { const on = i >= de && i <= ate; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); pintar(); };
  const escolher = (i) => {  // junta com o trecho se for vizinho; senão, começa outro
    if (i === ate + 1 && ate - de + 1 < MAX) ate = i; else if (i === de - 1 && ate - de + 1 < MAX) de = i;
    else if (i === ate && ate > de) ate--; else if (i === de && ate > de) de++; else de = ate = i;
    marcar();
  };
  const pronto = (sim) => { salvar.disabled = copiar.disabled = !sim; ver.style.visibility = sim ? "" : "hidden"; };
  const pintarTons = () => tons.replaceChildren(...TONS().map(([f], i) => { const b = el("button"); b.style.setProperty("--c", f); b.setAttribute("aria-label", ["Cor da capa", "Cor clara", "Preto", "Branco"][i]); b.setAttribute("aria-pressed", i === tom); b.onclick = () => { tom = i; pintarTons(); pintar(); }; return b; }));
  const blob = () => new Promise((r) => tela.toBlob(r));
  salvar.onclick = async () => {
    const a = document.createElement("a"); a.href = URL.createObjectURL(await blob());
    a.download = (J ? `${J.mapa || "CS2"} ${J.meu} a ${J.deles}.png` : `${L.titulo} - letra.png`).replace(/[\\/:*?"<>|]/g, ""); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  };
  copiar.onclick = async () => { try { await navigator.clipboard.write([new ClipboardItem({ "image/png": blob() })]); copiar.textContent = "Copiado"; } catch { copiar.textContent = "Não deu para copiar"; } setTimeout(() => { copiar.textContent = "Copiar"; }, 2000); };
  sair.onclick = () => d.close(); d.onclick = (e) => { if (e.target === d) d.close(); };
  d.onkeydown = (e) => e.stopPropagation();  // para os atalhos do app não reagirem

  window.djCartao = {
    async abrir(tipo = "") {
      const eu = ++pedido; L = J = null; d.classList.toggle("jogo", tipo === "jogo");
      if (tipo === "jogo") {
        const j = await window.djPonte?.pedir("partida");
        if (eu !== pedido) return;
        if (!j || j.meu == null) return window.djAviso?.("Ainda não tem partida para mostrar. Jogue uma de CS2 até o fim com o YT Music aberto.");
        J = j; foto = null; matiz = "#1ed760"; tela.setAttribute("aria-label", `Cartão da partida: ${j.meu} a ${j.deles}`);
        const id = (j.musicas[j.sorte] || j.musicas[0])?.id, img = new Image(); img.crossOrigin = "anonymous"; img.src = `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
        if (/^[\w-]{11}$/.test(id || "")) await img.decode().then(() => { foto = img; matiz = window.djCorDe?.(img) || matiz; }).catch(() => {});
        if (eu !== pedido) return;
        pintarTons(); pronto(true); pintar(); if (!d.open) d.showModal(); return;
      }
      tela.setAttribute("aria-label", "Prévia do cartão"); linhas.replaceChildren(); pronto(false); dica.textContent = "Procurando a letra..."; if (!d.open) d.showModal();
      const r = await window.djLetra?.().catch(() => null);
      if (eu !== pedido) return;
      const uteis = (r?.linhas || []).filter((l) => l.x && l.x !== "♪");
      if (!uteis.length) { dica.textContent = "Não achei a letra dessa música, então não dá para fazer o cartão."; return; }
      const agora = uteis.findLastIndex((l) => l.t <= r.agora);
      L = { ...r, linhas: uteis }; de = ate = Math.max(0, agora);
      if (de + 1 < uteis.length) ate = de + 1;
      dica.textContent = `Toque nas linhas para montar o trecho, até ${MAX} seguidas.`;
      linhas.replaceChildren(...uteis.map((l, i) => { const b = el("button", "", null, l.x); b.onclick = () => escolher(i); return b; }));
      foto = null; matiz = "#1ed760";
      const img = new Image(); img.crossOrigin = "anonymous"; img.src = r.capa;
      await img.decode().then(() => { foto = img; matiz = window.djCorDe?.(img) || matiz; }).catch(() => {});
      if (eu !== pedido) return;
      pintarTons(); pronto(true); marcar(); linhas.children[de].scrollIntoView({ block: "center" });
    },
  };
}
