// Mini player: janelinha por cima dos outros programas. Só existe (e só gasta memória) enquanto está ligada.
import { BrowserWindow, ipcMain, screen } from "electron";
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const pasta = path.dirname(fileURLToPath(import.meta.url));
const arquivo = path.join(process.env.APPDATA, "YTMusic DJ", "mini.json");
const L = 336, A = 88;

export function prepararMini(janela) {
  let mini = null, ultimo = null;
  const naPagina = (js) => janela.isDestroyed() || janela.webContents.executeJavaScript(js, true).catch(() => {});
  const clicar = (s) => naPagina(`document.querySelector("ytmusic-player-bar ${s}")?.click()`);
  const lugar = () => {
    try {
      const { x, y } = JSON.parse(readFileSync(arquivo, "utf8"));
      // o monitor onde ele estava pode ter sido desligado
      if (screen.getAllDisplays().some(({ workArea: w }) => x >= w.x - 20 && y >= w.y - 20 && x + L <= w.x + w.width + 20 && y + A <= w.y + w.height + 20)) return { x, y };
    } catch { /* primeira vez */ }
    const w = screen.getPrimaryDisplay().workArea;
    return { x: w.x + w.width - L - 20, y: w.y + w.height - A - 20 };
  };
  const abrir = () => {
    if (mini) return;
    const m = mini = new BrowserWindow({
      ...lugar(), width: L, height: A, frame: false, resizable: false, maximizable: false, minimizable: false, fullscreenable: false,
      skipTaskbar: true, focusable: false, alwaysOnTop: true, show: false, backgroundColor: "#161616", title: "Mini player",  // sem foco: não tira você do jogo
      webPreferences: { preload: path.join(pasta, "mini-preload.cjs"), sandbox: true, contextIsolation: true, nodeIntegration: false },
    });
    m.setAlwaysOnTop(true, "screen-saver");
    m.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    m.webContents.on("will-navigate", (e) => e.preventDefault());
    m.webContents.on("did-finish-load", () => { if (ultimo) m.webContents.send("estado", ultimo); m.showInactive(); });
    m.on("moved", () => { const [x, y] = m.getPosition(); try { writeFileSync(arquivo, JSON.stringify({ x, y })); } catch (e) { console.error("Mini:", e); } });
    m.on("closed", () => { if (mini === m) mini = null; });
    m.loadFile(path.join(pasta, "mini.html"));
  };
  const fechar = () => { mini?.destroy(); mini = null; };

  ipcMain.on("dj:mini", (e, sim) => { if (e.sender === janela.webContents) sim ? abrir() : fechar(); });
  ipcMain.on("dj:estado", (e, s) => { if (e.sender === janela.webContents) { ultimo = s; mini?.webContents.send("estado", s); } });
  ipcMain.on("dj:comando", (e, c) => {
    if (e.sender !== mini?.webContents) return;
    if (c === "tocar") clicar("#play-pause-button");
    else if (c === "proxima") clicar(".next-button");
    else if (c === "anterior") clicar(".previous-button");
    else if (c === "fechar") naPagina("djAjustes.mudar({ mini: false })");
    else if (c === "abrir") { if (janela.isMinimized()) janela.restore(); janela.show(); janela.focus(); }
  });
  janela.on("closed", fechar);
}
