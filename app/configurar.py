"""Ajusta o YT Music (Pear Desktop) para o DJ e liga o modo CS2. Rode com o app fechado; pode repetir à vontade.
python configurar.py            aplica
python configurar.py --teste    confere a lógica sem tocar em nada"""
import json, os, pathlib, re, secrets, shutil, sys, tempfile, time

AQUI = pathlib.Path(__file__).resolve().parent
CONFIG = pathlib.Path(os.environ["APPDATA"]) / "YouTube Music/config.json"
GSI = pathlib.Path(os.environ["APPDATA"]) / "YTMusic DJ/gsi.token"
CS2 = "steamapps/common/Counter-Strike Global Offensive/game/csgo/cfg"
PLUGINS = {
    "api-server": {"enabled": True, "hostname": "127.0.0.1", "port": 26538},  # só este PC alcança
    "crossfade": {"enabled": True, "fadeInDuration": 3000, "fadeOutDuration": 5000, "secondsBeforeEnd": 5, "fadeScaling": "linear"},
    "precise-volume": {"enabled": True},
    "synced-lyrics": {"enabled": True},
    "scrobbler": {"enabled": True},
    # brigam com o tema e com o vinil
    "album-color-theme": {"enabled": False}, "ambient-mode": {"enabled": False}, "blur-nav-bar": {"enabled": False},
}


def ajustar(cfg):
    for nome, v in PLUGINS.items():
        cfg.setdefault("plugins", {}).setdefault(nome, {}).update(v)
    op = cfg.setdefault("options", {})
    op["autoUpdates"] = False  # uma atualização desfaz as mudanças
    tema = str(AQUI / "spotify.css")
    op["themes"] = [t for t in op.get("themes") or [] if pathlib.Path(t).name != "spotify.css"] + [tema]
    return cfg


def pastas_steam():
    try:
        import winreg
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Valve\Steam") as k:
            raiz = pathlib.Path(winreg.QueryValueEx(k, "SteamPath")[0])
        vdf = (raiz / "steamapps/libraryfolders.vdf").read_text(encoding="utf-8")
    except OSError:
        return []
    return [pathlib.Path(p.replace("\\\\", "\\")) for p in re.findall(r'"path"\s+"([^"]+)"', vdf)]


def ligar_cs2(pastas):
    achou = False
    for p in pastas:
        if (p / CS2).is_dir():
            if not GSI.exists():
                GSI.parent.mkdir(exist_ok=True)
                GSI.write_text(secrets.token_urlsafe(24))
            (p / CS2 / "gamestate_integration_dj.cfg").write_text(modelo(GSI.read_text()), encoding="utf-8")
            achou = True
    return achou


def modelo(senha):
    return f'''"DJ YT Music"
{{
 "uri" "http://127.0.0.1:26540/gsi"
 "timeout" "2.0"
 "buffer" "0.1"
 "throttle" "0.1"
 "heartbeat" "15.0"
 "auth" {{ "token" "{senha}" }}
 "data" {{ "provider" "1" "map" "1" "round" "1" "player_id" "1" "player_state" "1" "player_match_stats" "1" }}
}}
'''


def teste():
    antes = {"options": {"themes": ["C:/x/outro.css", "D:/velho/spotify.css"], "language": "pt-BR"},
             "plugins": {"scrobbler": {"enabled": False, "scrobblers": {"lastfm": {"sessionKey": "s"}}}}}
    c = ajustar(json.loads(json.dumps(antes)))
    assert c["plugins"]["scrobbler"] == {"enabled": True, "scrobblers": {"lastfm": {"sessionKey": "s"}}}  # não perde o login
    assert c["options"]["themes"] == ["C:/x/outro.css", str(AQUI / "spotify.css")] and c["options"]["language"] == "pt-BR"
    assert ajustar(json.loads(json.dumps(c))) == c  # repetir não muda nada
    assert ajustar({})["plugins"]["api-server"]["hostname"] == "127.0.0.1"
    with tempfile.TemporaryDirectory() as d:
        assert not ligar_cs2([pathlib.Path(d)])
    print("ok")


if __name__ == "__main__":
    if "--teste" in sys.argv:
        sys.exit(teste())
    copia = CONFIG.with_name(f"config.json.bak-{time.strftime('%Y%m%d-%H%M%S')}")
    shutil.copy2(CONFIG, copia)
    cfg = ajustar(json.loads(CONFIG.read_text(encoding="utf-8")))
    CONFIG.write_text(json.dumps(cfg, ensure_ascii=False, indent="\t"), encoding="utf-8")
    print("Configuração aplicada. Cópia da anterior:", copia)
    print("Modo CS2 ligado." if ligar_cs2(pastas_steam()) else "CS2 não encontrado; o resto funciona igual.")
