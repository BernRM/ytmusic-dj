const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("mini", {
  aoMudar: (f) => ipcRenderer.on("estado", (_, s) => f(s)),
  comando: (c) => ipcRenderer.send("dj:comando", String(c)),
});
