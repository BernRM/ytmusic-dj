"""Descobre se você está no meio da ação, sem tocar em nenhum jogo.
CS2: o próprio jogo avisa (Game State Integration, da Valve). LoL/TFT: API local oficial da Riot.
Outros: só olha qual janela está na frente."""
import ctypes, json, ssl, time, urllib.request
from ctypes import wintypes

JANELA = {"valorant-win64-shipping.exe": "Valorant", "deadlock.exe": "Deadlock", "project8.exe": "Deadlock"}
LOL = "league of legends.exe"


def cs2_em_acao(d):
    """True só com você vivo em round valendo; morto ou assistindo, a música volta."""
    jogador = d.get("player", {})
    return (d.get("map", {}).get("phase") == "live" and d.get("round", {}).get("phase") == "live"
            and jogador.get("steamid") == d.get("provider", {}).get("steamid")
            and jogador.get("state", {}).get("health", 0) > 0)


def lol_vivo(nome, jogadores):
    for j in jogadores:
        if nome and nome in (j.get("riotId"), j.get("summonerName"), j.get("riotIdGameName")):
            return not j.get("isDead")
    return True


class _Proc(ctypes.Structure):
    _fields_ = [("dwSize", wintypes.DWORD), ("cntUsage", wintypes.DWORD), ("pid", wintypes.DWORD),
                ("heap", ctypes.c_size_t), ("mod", wintypes.DWORD), ("threads", wintypes.DWORD),
                ("pai", wintypes.DWORD), ("pri", wintypes.LONG), ("flags", wintypes.DWORD), ("exe", wintypes.WCHAR * 260)]


_k, _u = ctypes.WinDLL("kernel32"), ctypes.WinDLL("user32")
_k.CreateToolhelp32Snapshot.restype = wintypes.HANDLE
_k.Process32FirstW.argtypes = _k.Process32NextW.argtypes = [wintypes.HANDLE, ctypes.POINTER(_Proc)]
_k.CloseHandle.argtypes = [wintypes.HANDLE]
_u.GetForegroundWindow.restype = wintypes.HWND
_u.GetWindowThreadProcessId.argtypes = [wintypes.HWND, ctypes.POINTER(wintypes.DWORD)]
_visto = (0, "")


def exe_na_frente():
    """Nome do programa em primeiro plano, pela lista do Windows (não abre o processo do jogo)."""
    global _visto
    pid = wintypes.DWORD()
    _u.GetWindowThreadProcessId(_u.GetForegroundWindow(), ctypes.byref(pid))
    if pid.value != _visto[0]:
        nome, foto, p = "", _k.CreateToolhelp32Snapshot(2, 0), _Proc()
        p.dwSize = ctypes.sizeof(p)
        ok = _k.Process32FirstW(foto, ctypes.byref(p))
        while ok:
            if p.pid == pid.value:
                nome = p.exe.lower()
                break
            ok = _k.Process32NextW(foto, ctypes.byref(p))
        _k.CloseHandle(foto)
        _visto = (pid.value, nome)
    return _visto[1]


def _lol(rota):
    ctx = ssl._create_unverified_context()  # o certificado do jogo é próprio; só fala com este PC
    with urllib.request.urlopen("https://127.0.0.1:2999/liveclientdata/" + rota, timeout=1, context=ctx) as r:
        return json.load(r)


class Jogos:
    def __init__(self):
        self.gsi, self.quando, self.acao_ate = {}, 0, 0

    def receber(self, d):
        self.gsi, self.quando = d, time.time()

    def ler(self):
        """(em ação?, texto para o painel)"""
        acao, texto = False, ""
        exe = exe_na_frente()
        if time.time() - self.quando < 35 and self.gsi.get("map"):
            acao = cs2_em_acao(self.gsi)
            texto = "CS2: em round" if acao else "CS2: fora do round"
        elif exe == LOL:
            try:
                acao = lol_vivo(_lol("activeplayername"), _lol("playerlist"))
                texto = "LoL: em jogo" if acao else "LoL: esperando renascer"
            except (OSError, ValueError):
                texto = "LoL: carregando"
        elif exe in JANELA:
            acao, texto = True, JANELA[exe] + " na tela"
        agora = time.time()
        if acao:
            self.acao_ate = agora + 1.2
        return agora < self.acao_ate, texto  # espera um instante antes de subir o som


def teste():
    d = {"provider": {"steamid": "1"}, "map": {"phase": "live"}, "round": {"phase": "live"},
         "player": {"steamid": "1", "state": {"health": 80}}}
    assert cs2_em_acao(d)
    assert not cs2_em_acao({**d, "round": {"phase": "freezetime"}})
    assert not cs2_em_acao({**d, "player": {"steamid": "1", "state": {"health": 0}}})
    assert not cs2_em_acao({**d, "player": {"steamid": "2", "state": {"health": 100}}})  # assistindo outro
    assert not cs2_em_acao({"provider": {"steamid": "1"}, "player": {"steamid": "1", "activity": "menu"}})
    js = [{"riotId": "A#BR1", "isDead": True}, {"riotId": "B#BR1", "isDead": False}]
    assert not lol_vivo("A#BR1", js) and lol_vivo("B#BR1", js)
    assert exe_na_frente().endswith(".exe") or exe_na_frente() == ""
    print("jogos ok")


if __name__ == "__main__":
    teste()
