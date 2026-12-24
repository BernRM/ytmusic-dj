"""Conquistas: o que você já fez ouvindo música e o prêmio de cada uma (adesivo ou cor de disco).
Rodar este arquivo só executa o teste da lógica."""
import datetime as dt, json, os, threading, time, urllib.parse
import estante

FEITOS = ("disco", "virada")  # o que a página do YT Music avisa
OURO = "conic-gradient(#a8741a,#ffe08a,#b9831f,#f6cf66,#96640f,#ffe9a6,#bd8a28,#a8741a)"
RARO = "conic-gradient(#ff8ac2,#ffd27a,#b7ff9a,#7fe9ff,#a79bff,#ff8ac2,#ffd27a,#7fe9ff,#ff8ac2)"
DUPLO = "conic-gradient(#dba23c 0 50%,#4f86c6 0)"

# desenho em 100x100; a borda branca de adesivo recortado é o contorno do primeiro traço
RODA = '<circle cx="50" cy="50" r="42" fill="{}" stroke="#fff" stroke-width="8"/>'
FOLHA = "M50 50C38 42 26 30 34 20C40 12 48 16 50 24C52 16 60 12 66 20C74 30 62 42 50 50Z"
BORDA = 'stroke="#fff" stroke-width="16" stroke-linejoin="round"'
ESTRELA = "M50 12L61.5 36.5L88 40L68.5 58.5L73.5 85L50 72L26.5 85L31.5 58.5L12 40L38.5 36.5Z"
CHAMA = "M52 10C56 28 80 38 78 62C77 79 65 90 50 90C35 90 23 79 22 63C21 49 32 42 35 30C41 34 43 39 44 45C52 36 55 24 52 10Z"
COROA = "M14 74L10 32L32 48L50 20L68 48L90 32L86 74Z"
TREVO = "".join(f'<path d="{FOLHA}" transform="rotate({a} 50 50)"/>' for a in (45, 135, 225, 315)) + '<path d="M50 50Q54 72 66 88" fill="none" stroke-width="{}" stroke-linecap="round" stroke="{}"/>'
ADESIVOS = {
    "estrela": f'<path d="{ESTRELA}" fill="#fff" {BORDA}/><path d="{ESTRELA}" fill="#ffc93c"/><circle cx="50" cy="53" r="14" fill="#1b1b1f"/><circle cx="50" cy="53" r="5" fill="#ff5a6e"/>',
    "lua": RODA.format("#3b2a78") + '<path d="M60 22A30 30 0 1 0 78 62A25 25 0 0 1 60 22Z" fill="#ffe08a"/><circle cx="72" cy="32" r="3.5" fill="#fff"/><circle cx="80" cy="46" r="2.5" fill="#fff"/><circle cx="66" cy="48" r="2" fill="#fff"/>',
    "bussola": RODA.format("#0f8b8d") + '<circle cx="50" cy="50" r="30" fill="none" stroke="#ffffff66" stroke-width="3"/><path d="M69 31L57 57L43 43Z" fill="#ff5a4e"/><path d="M31 69L43 43L57 57Z" fill="#fff"/>',
    "chama": f'<path d="{CHAMA}" {BORDA}/><path d="{CHAMA}" fill="#ff6a2b"/><path d="M50 84C39 84 33 76 34 66C35 58 41 55 44 48C54 53 66 60 66 70C66 79 59 84 50 84Z" fill="#ffd447"/>',
    "lados": RODA.format("#ff5a7a") + '<path d="M50 12A38 38 0 0 1 50 88Z" fill="#2563c9"/><g font-family="Segoe UI" font-weight="800" font-size="34" fill="#fff" text-anchor="middle"><text x="31" y="62">A</text><text x="69" y="62">B</text></g>',
    "trevo": f'<g {BORDA} fill="#fff">{TREVO.format(18, "#fff")}</g><g fill="#2fa84f">{TREVO.format(6, "#1f7d39")}</g>',
    "coroa": f'<path d="{COROA}" {BORDA}/><path d="{COROA}" fill="#f7b52c"/><path d="M14 66H86L85 76H15Z" fill="#c9821a"/><circle cx="50" cy="56" r="6" fill="#e0405e"/><circle cx="29" cy="58" r="4.5" fill="#2f7fe0"/><circle cx="71" cy="58" r="4.5" fill="#2f7fe0"/>',
}


def imagem(nome):
    return "data:image/svg+xml," + urllib.parse.quote(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">{ADESIVOS[nome]}</svg>')


adesivo = lambda nome, texto: {"tipo": "adesivo", "nome": texto, "img": imagem(nome)}
cor = lambda css, texto: {"tipo": "cor", "nome": texto, "css": css}

# id: nome, como ganhar, meta, prêmio
LISTA = {
    "prateleira": ("Primeira prateleira", "Tenha 10 discos na sua estante.", 10, adesivo("estrela", "Adesivo de estrela")),
    "ouro": ("Pé de ouro", "Leve um disco até o nível ouro.", estante.NIVEIS[3], cor(OURO, "Vinil dourado")),
    "raro": ("Peça de museu", "Leve um disco até a edição rara.", estante.NIVEIS[4], cor(RARO, "Vinil holográfico")),
    "curioso": ("Ouvido curioso", "Ouça 500 artistas diferentes.", 500, adesivo("bussola", "Adesivo de bússola")),
    "coruja": ("Coruja", "Ouça 100 músicas entre meia-noite e 5 da manhã.", 100, adesivo("lua", "Adesivo de lua")),
    "chama": ("Sem pular um dia", "Ouça música 14 dias seguidos.", 14, adesivo("chama", "Adesivo de chama")),
    "agulha": ("Agulha gasta", "Chegue a 2.000 músicas ouvidas.", 2000, cor("#e0243cb8", "Vinil vermelho transparente")),
    "inteiro": ("Do começo ao fim", "Ouça 10 discos inteiros no modo álbum.", 10, cor("#2f8fffa6", "Vinil azul transparente")),
    "virada": ("Mão de DJ", "Vire 5 discos para o lado B com o mouse.", 5, adesivo("lados", "Adesivo lado A e lado B")),
    "amuleto": ("Amuleto", "Vença 5 partidas de CS2 com a mesma música.", 5, adesivo("trevo", "Adesivo de trevo")),
    "embalo": ("No embalo", "Vença 3 partidas de CS2 seguidas.", 3, cor(DUPLO, "Vinil meio TR, meio CT")),
    "craque": ("Craque", "Seja MVP 50 vezes no CS2.", 50, adesivo("coroa", "Adesivo de coroa")),
}


def medir(h, discos, cs, feitos):
    """Quanto você já andou em cada conquista."""
    horas = [dt.datetime.fromtimestamp(x[0]) for x in h]
    melhor = seguidos = 0
    antes = None
    for dia in sorted({d.date() for d in horas}):
        seguidos = seguidos + 1 if antes and (dia - antes).days == 1 else 1
        melhor, antes = max(melhor, seguidos), dia
    topo = max((d["vezes"] for d in discos), default=0)
    return {"prateleira": len(discos), "ouro": topo, "raro": topo, "curioso": len({estante.curto(x[1]) for x in h}), "coruja": sum(d.hour < 5 for d in horas),
            "chama": melhor, "agulha": len(h), "inteiro": feitos.get("disco", 0), "virada": feitos.get("virada", 0),
            "amuleto": max(cs["vitorias"].values(), default=0), "embalo": cs["melhor"], "craque": cs["mvps"]}


class Conquistas:
    def __init__(self, arq=None):
        self.arq, self.trava = arq, threading.RLock()
        self.feitos, self.ganhas, self.valores = {}, {}, {}  # ganhas: id -> quando, na ordem
        try:
            salvo = json.loads(arq.read_text(encoding="utf-8"))
            self.feitos, self.ganhas = salvo["feitos"], salvo["ganhas"]
        except (AttributeError, OSError, ValueError, KeyError):
            pass

    def salvar(self):
        if self.arq:
            tmp = self.arq.with_suffix(".tmp")
            tmp.write_text(json.dumps({"feitos": self.feitos, "ganhas": self.ganhas}), encoding="utf-8")
            os.replace(tmp, self.arq)

    def fez(self, o_que):
        with self.trava:
            self.feitos[o_que] = self.feitos.get(o_que, 0) + 1
            self.salvar()

    def conferir(self, est, cs):
        """Refaz as contas. O que já foi ganho não se perde."""
        with self.trava:
            self.valores = medir(list(est.h), est.discos(), cs, self.feitos)
            novas = [k for k, (_, _, meta, _) in LISTA.items() if k not in self.ganhas and self.valores[k] >= meta]
            if novas:
                self.ganhas.update(dict.fromkeys(novas, int(time.time())))
                self.salvar()
            return novas

    def nomes(self):
        """Na ordem em que foram ganhas, ou None enquanto as contas não foram feitas."""
        with self.trava:
            return [LISTA[k][0] for k in self.ganhas if k in LISTA] if self.valores else None

    def dados(self):
        with self.trava:
            return [{"id": k, "nome": nome, "como": como, "meta": meta, "tem": min(meta, self.valores.get(k, 0)), "quando": self.ganhas.get(k, 0), "premio": premio}
                    for k, (nome, como, meta, premio) in LISTA.items()]


def teste():
    import xml.etree.ElementTree as ET
    for k in ADESIVOS:
        ET.fromstring(urllib.parse.unquote(imagem(k).split(",", 1)[1]))
    assert len({p["nome"] for *_, p in LISTA.values()}) == len(LISTA)
    ini = dt.datetime(2026, 11, 1, 3)
    h = [[int((ini + dt.timedelta(days=i, minutes=j)).timestamp()), f"A{i}", "m", "D"] for i in range(13) for j in range(3)]
    cs = {"vitorias": {}, "seguidas": 0, "melhor": 0, "mvps": 0}
    e, c = estante.Estante(h), Conquistas()
    assert c.nomes() is None
    assert c.conferir(e, cs) == ["prateleira"] and c.conferir(e, cs) == [] and c.nomes() == ["Primeira prateleira"]
    v = c.valores
    assert (v["prateleira"], v["ouro"], v["coruja"], v["chama"], v["agulha"], v["curioso"]) == (13, 3, 39, 13, 39, 13), v
    e.h.append([int((ini + dt.timedelta(days=15)).timestamp()), "Z", "m", "D"])  # pulou dois dias
    c.conferir(e, cs); assert c.valores["chama"] == 13
    for _ in range(5): c.fez("virada")
    cs.update(vitorias={"x": 5, "y": 1}, melhor=3)
    assert c.conferir(e, cs) == ["virada", "amuleto", "embalo"]
    e.h.clear(); assert c.conferir(e, cs) == [] and "Primeira prateleira" in c.nomes()  # o que ganhou não some
    d = {x["id"]: x for x in c.dados()}
    assert d["virada"]["tem"] == 5 and d["virada"]["quando"] and not d["craque"]["quando"] and d["amuleto"]["premio"]["img"].startswith("data:image/svg+xml,")
    print("conquistas ok")


if __name__ == "__main__":
    teste()
