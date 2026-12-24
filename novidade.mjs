// Janela "tem versão nova": mostra o que mudou e atualiza com um clique. Roda dentro da página do YT Music.
export function novidade() {
  if (window.djNovidade || location.host !== "music.youtube.com") return;
  const el = (tag, id, pai, texto) => { const e = document.createElement(tag); if (id) e.id = id; if (texto) e.textContent = texto; pai?.append(e); return e; };
  el("style", "", document.head).textContent = `
    #nv{border:0;padding:28px 30px 26px;border-radius:18px;width:min(480px,92vw);max-height:84vh;box-sizing:border-box;background:var(--dj-base,#181818);color:#fff;font:400 15px/1.5 "Segoe UI Variable Text","Segoe UI",sans-serif;box-shadow:0 30px 90px #000c;overflow-y:auto;scrollbar-width:thin}
    #nv::backdrop{background:#000a}#nv:focus{outline:none!important}
    #nv h2{margin:0;font:700 24px/1.2 "Segoe UI Variable Display","Segoe UI",sans-serif}#nv p{margin:8px 0 0;color:#b9b9b9}
    #nv ul{margin:18px 0 0;padding:0 0 0 20px}#nv li{padding:3px 0}#nv li::marker{color:var(--dj-cor,#1ed760)}
    #nv-acoes{display:flex;gap:10px;margin-top:24px}#nv button{font:inherit;color:inherit;border:0;cursor:pointer;border-radius:99px;padding:10px 20px;font-weight:650;background:#ffffff1f}#nv button:hover{background:#ffffff33}
    #nv #nv-ir{background:var(--dj-cor,#1ed760);color:#111}#nv button:disabled{opacity:.55;cursor:default}#nv :focus-visible{outline:2px solid #fff;outline-offset:2px}`;
  const d = el("dialog", "nv", document.body); d.setAttribute("aria-labelledby", "nv-t");
  const titulo = el("h2", "nv-t", d), lista = el("ul", "", d), frase = el("p", "", d), acoes = el("div", "nv-acoes", d);
  const ir = el("button", "nv-ir", acoes, "Atualizar agora"), sair = el("button", "", acoes, "Depois");
  frase.setAttribute("role", "status");
  let r = null, indo = false;
  const pintar = () => {
    const nova = r?.nova;
    titulo.textContent = !r || r.estado === "procurando" ? "Procurando atualização..." : nova ? `Versão ${nova} disponível` : r.erro ? "Não deu para conferir" : "Você está na versão mais nova";
    lista.replaceChildren(...(nova ? r.notas.split("\n").filter((l) => /^\s*[-*] /.test(l)).slice(0, 12).map((l) => el("li", "", null, l.replace(/^\s*[-*] /, "").replace(/\*\*|`/g, ""))) : []));
    lista.hidden = !lista.children.length; ir.hidden = !nova; ir.disabled = indo; sair.textContent = nova ? "Depois" : "Fechar"; sair.disabled = indo;
    frase.textContent = r?.erro || (indo ? "Baixando. O app já vai fechar e abrir de novo." : nova ? `Você está na ${r.versao}. O app fecha, troca os arquivos e abre de novo sozinho. Seus ajustes ficam como estão.` : r ? `Versão ${r.versao}.` : "");
  };
  const ler = async () => { r = (await window.djPonte.pedir("resumo"))?.atualizacao || r; pintar(); return r; };
  const espera = () => new Promise((ok) => setTimeout(ok, 1000));
  ir.onclick = async () => {
    indo = true; pintar(); await window.djPonte.pedir("atualizar");
    for (let i = 0; i < 90; i++) { await espera(); await ler(); if (r.estado === "pronto") return window.djPonte.pedir("reiniciar"); if (!r.estado) break; }
    indo = false; pintar();
  };
  sair.onclick = () => d.close(); d.onclick = (e) => { if (e.target === d && !indo) d.close(); };
  d.addEventListener("cancel", (e) => { if (indo) e.preventDefault(); }); d.onkeydown = (e) => e.stopPropagation();
  window.djNovidade = {
    async abrir(procurar) {
      r = null; pintar(); if (!d.open) d.showModal();
      if (procurar) { await window.djPonte.pedir("procurar"); await espera(); }
      for (let i = 0; i < 25; i++) { if (!await ler()) { frase.textContent = "O DJ ainda está ligando. Tente de novo em alguns segundos."; return; } if (r.estado !== "procurando") return; await espera(); }
    },
  };
}
