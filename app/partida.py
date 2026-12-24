"""Acompanha a partida de CS2 pelo que o próprio jogo avisa: seus MVPs e qual música tocava em cada round.
Rodar este arquivo só executa o teste da lógica."""
import collections, json, os, re, threading, time
import dj

chave = lambda a, t: (dj.norm(a) or a.lower().strip()) + "|" + (dj.norm(t) or t.lower().strip())
MAPAS = {"dust2": "Dust II", "office": "Office"}


def nome_mapa(x):
    x = re.sub(r"^(de|cs|ar|gd)_", "", str(x or "").split("/")[-1])
    return MAPAS.get(x, x.replace("_", " ").title())


class Partida:
    def __init__(self, arq=None):
        self.arq, self.trava, self.sinal = arq, threading.RLock(), threading.Condition()
        self.contas = {"vitorias": {}, "seguidas": 0, "melhor": 0, "mvps": 0}  # para as conquistas
        self.musicas, self.ultima, self.cartao = {}, "", None  # chave: [artista, música, rounds ganhos, rounds]
        try:
            salvo = json.loads(arq.read_text(encoding="utf-8"))
            self.musicas, self.ultima, self.cartao = salvo["musicas"], salvo["ultima"], salvo.get("cartao")
            self.contas.update(salvo.get("contas") or {})
        except (AttributeError, OSError, ValueError, KeyError):
            pass
        self.mvp, self.fim = 0, {"n": 0, "texto": ""}
        self.quando = 0
        self.zerar()

    def zerar(self):
        self.lado, self.mvps, self.ao_vivo, self.acabou, self.round = None, None, False, False, 0
        self.tocou, self.desta = collections.Counter(), {}
        self.rounds, self.ids, self.stats = [], {}, {}  # rounds: [ganhou, chave da música]

    def receber(self, d):
        with self.trava:
            self.quando = time.time()
            mapa, eu = d.get("map") or {}, d.get("player") or {}
            n = mapa.get("round") or 0
            if not mapa or mapa.get("phase") == "warmup" or n < self.round:
                self.zerar()
            if mapa.get("phase") not in ("live", "intermission", "gameover"):
                return
            self.round = n
            if eu.get("steamid") and eu["steamid"] == d.get("provider", {}).get("steamid"):  # morto, o jogo mostra quem você assiste
                self.lado = eu.get("team") or self.lado
                ms = eu.get("match_stats") or {}
                mvps = ms.get("mvps")
                self.stats.update({k: ms[k] for k in ("kills", "deaths", "assists", "mvps") if isinstance(ms.get(k), int)})
                if mvps is not None:
                    if self.mvps is not None and mvps > self.mvps:
                        with self.sinal:
                            self.mvp += 1
                            self.sinal.notify_all()
                        self.contas["mvps"] += mvps - self.mvps
                        self.salvar()
                    self.mvps = max(mvps, self.mvps or 0)  # um aviso atrasado não conta o mesmo MVP duas vezes
            r = d.get("round") or {}
            if r.get("phase") == "live" and not self.ao_vivo:
                self.ao_vivo = True
                self.tocou.clear()
            elif r.get("phase") == "over" and self.ao_vivo and r.get("win_team"):
                self.ao_vivo = False
                self.anotar(r["win_team"] == self.lado)
            elif r.get("phase") == "freezetime":
                self.ao_vivo = False
            if mapa["phase"] == "gameover" and not self.acabou:
                self.acabou = True
                self.fechar(mapa)
            elif self.acabou and self.cartao and self.cartao["stats"] != self.stats:  # os números do último round chegam depois
                self.cartao["stats"] = dict(self.stats)
                self.salvar()

    def ouvindo(self, artista, musica, vid=""):
        """Chamado a cada segundo de música tocando."""
        with self.trava:
            if self.ao_vivo and time.time() - self.quando < 35 and musica:
                self.tocou[artista, musica] += 1
                if vid:
                    self.ids[chave(artista, musica)] = vid

    def anotar(self, ganhou):
        if not self.lado:
            return
        self.rounds.append([bool(ganhou), chave(*self.tocou.most_common(1)[0][0]) if self.tocou else ""])
        if not self.tocou:
            return
        a, t = self.tocou.most_common(1)[0][0]
        for onde in (self.musicas, self.desta):
            m = onde.setdefault(chave(a, t), [a, t, 0, 0])
            m[2] += ganhou
            m[3] += 1
        self.salvar()

    def fechar(self, mapa):
        boas = sorted((m for m in self.desta.values() if m[3] >= 2 and m[2]), key=lambda m: (-m[2] / m[3], -m[3]))
        if len(self.rounds) < 3:
            return
        meu, deles = ((mapa.get(f"team_{x}") or {}).get("score") for x in (("ct", "t") if self.lado == "CT" else ("t", "ct")))
        placar = "" if meu is None or deles is None else f"{'Vitória' if meu > deles else 'Derrota' if meu < deles else 'Empate'} por {meu} a {deles}. "
        self.ultima = placar.strip()
        if boas:
            _, t, g, n = boas[0]
            self.ultima = f"{placar}Com {t}, você ganhou {g} de {n} rounds."
        if None not in (meu, deles):
            c, ganhou = self.contas, meu > deles
            c["seguidas"] = c["seguidas"] + 1 if ganhou else 0
            c["melhor"] = max(c["melhor"], c["seguidas"])
            for k, m in self.desta.items():
                if ganhou and m[3] >= 2:
                    c["vitorias"][k] = c["vitorias"].get(k, 0) + 1
        tocadas = list(self.desta)
        self.cartao = {"mapa": nome_mapa(mapa.get("name")), "meu": meu, "deles": deles, "quando": int(time.time()), "stats": dict(self.stats),
                       "rounds": [[g, tocadas.index(k) if k else -1] for g, k in self.rounds],
                       "musicas": [{"a": m[0], "t": m[1], "g": m[2], "n": m[3], "id": self.ids.get(k, "")} for k, m in self.desta.items()],
                       "sorte": list(self.desta.values()).index(boas[0]) if boas else -1}
        self.fim = {"n": self.fim["n"] + 1, "texto": self.ultima}
        self.salvar()

    def salvar(self):
        if self.arq:
            tmp = self.arq.with_suffix(".tmp")
            tmp.write_text(json.dumps({"musicas": self.musicas, "ultima": self.ultima, "cartao": self.cartao, "contas": self.contas}, ensure_ascii=False), encoding="utf-8")
            os.replace(tmp, self.arq)

    def ranking(self, n=5):
        """As que mais dão sorte. Com poucos rounds, 1 de 1 não passa na frente de 7 de 9."""
        with self.trava:
            v = sorted((m for m in self.musicas.values() if m[3] >= 3), key=lambda m: -(m[2] + 2) / (m[3] + 4))
            return {"ultima": self.ultima, "cartao": bool(self.cartao), "top": [{"a": a, "t": t, "g": g, "n": k} for a, t, g, k in v[:n]]}

    def esperar_mvp(self, visto, prazo=25):
        with self.sinal:
            self.sinal.wait_for(lambda: self.mvp != visto, prazo)
            return self.mvp


def teste():
    def d(fase="live", mapa="live", rnd=1, mvps=0, venceu=None, quem="1", lado="CT", ct=0, t=0):
        return {"provider": {"steamid": "1"}, "map": {"phase": mapa, "round": rnd, "team_ct": {"score": ct}, "team_t": {"score": t}, "name": "de_dust2"},
                "round": {"phase": fase, **({"win_team": venceu} if venceu else {})},
                "player": {"steamid": quem, "team": lado, "match_stats": {"mvps": mvps, "kills": 20 + mvps}}}
    p = Partida()
    p.receber(d(mapa="warmup", mvps=3)); p.receber(d("freezetime", mvps=0)); assert p.mvp == 0
    def rodada(musica, venceu, n, **k):
        p.receber(d("live", rnd=n)); [p.ouvindo("Clash", musica, "id" + musica) for _ in range(5)]; p.ouvindo("Outro", "curta")
        p.receber(d("over", rnd=n + 1, venceu=venceu, **k)); p.receber(d("over", rnd=n + 1, venceu=venceu, **k))  # aviso repetido conta uma vez
    rodada("Hateful", "CT", 1, mvps=1); assert p.mvp == 1
    p.receber(d("freezetime", rnd=2, mvps=9, quem="2")); assert p.mvp == 1  # MVP de quem você assiste não é seu
    rodada("Hateful", "CT", 2, mvps=1); rodada("Hateful", "T", 3, mvps=1); rodada("Lost", "T", 4, mvps=1); rodada("Lost", "T", 5, mvps=1)
    assert p.mvp == 1 and p.musicas["clash|hateful"] == ["Clash", "Hateful", 2, 3], p.musicas
    p.receber(d("live", rnd=6, mvps=1)); p.ouvindo("Clash", "Hateful")
    p.receber(d("over", mapa="gameover", rnd=7, mvps=2, venceu="CT", ct=13, t=8))
    assert p.mvp == 2 and p.fim == {"n": 1, "texto": "Vitória por 13 a 8. Com Hateful, você ganhou 3 de 4 rounds."}, p.fim
    p.receber(d("over", mapa="gameover", rnd=7, mvps=2)); assert p.fim["n"] == 1
    assert p.contas == {"vitorias": {"clash|hateful": 1, "clash|lost": 1}, "seguidas": 1, "melhor": 1, "mvps": 2}, p.contas
    c = p.cartao
    assert (c["mapa"], c["meu"], c["deles"], c["sorte"], c["musicas"][0]["id"]) == ("Dust II", 13, 8, 0, "idHateful"), c
    assert c["rounds"] == [[True, 0], [True, 0], [False, 0], [False, 1], [False, 1], [True, 0]] and c["stats"]["kills"] == 22
    p.receber(d("over", mapa="gameover", rnd=7, mvps=3)); assert p.cartao["stats"]["mvps"] == 3 and p.mvp == 3; p.mvp = 2
    s = Partida()  # sem música ainda tem placar
    for i in (1, 2, 3): s.receber(d(rnd=i)); s.receber(d("over", rnd=i + 1, venceu="T"))
    s.receber(d("over", mapa="gameover", rnd=4, ct=1, t=2)); assert s.fim["texto"] == "Derrota por 1 a 2." and s.cartao["sorte"] == -1 and s.contas["melhor"] == 0
    assert [x["t"] for x in p.ranking()["top"]] == ["Hateful"]  # Lost só tem 2 rounds
    p.receber({"provider": {"steamid": "1"}, "player": {"steamid": "1", "activity": "menu"}}); assert not p.desta and p.mvps is None
    p.receber(d("live", mvps=5)); assert p.mvp == 2  # entrou no meio: só conta dali em diante
    p.receber(d("freezetime", rnd=2, mvps=5)); p.ouvindo("Clash", "x"); assert not p.tocou  # fora do round não conta
    threading.Timer(.2, lambda: p.receber(d("over", rnd=2, mvps=6))).start()
    assert p.esperar_mvp(2, 3) == 3 and p.esperar_mvp(3, .05) == 3
    print("partida ok")


if __name__ == "__main__":
    teste()
