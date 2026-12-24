"""Sua estante: os discos que você mais ouve, que evoluem conforme você ouve mais.
Rodar este arquivo só executa o teste da lógica."""
import collections, datetime as dt, hashlib, json, os, threading, time
import dj, retro

NIVEIS = (3, 6, 12, 25, 50)  # escutas para: entrar, colorido, prata, ouro, edição rara
SUBIU = ("{} entrou na sua estante", "{} ganhou vinil colorido na sua estante", "{} virou disco de prata na sua estante",
         "{} virou disco de ouro na sua estante", "{} virou edição rara na sua estante")
curto = lambda s: dj.norm(s) or s.lower().strip()  # norm apaga nomes em japonês
nivel = lambda n: sum(n >= x for x in NIVEIS) - 1


def montar(h):
    """Todos os discos do histórico, do mais ouvido ao menos. Música sem álbum vira um compacto com o nome dela."""
    linhas = [(u, a, retro.limpar(a, t), disco) for u, a, t, disco in h]
    albuns = collections.defaultdict(collections.Counter)
    for _, a, t, disco in linhas:
        if disco:
            albuns[curto(a), curto(t)][disco] += 1
    discos = {}
    for u, a, t, _ in linhas:
        do = albuns.get((curto(a), curto(t)))
        nome = do.most_common(1)[0][0] if do else t
        k = curto(a), curto(nome)
        d = discos.setdefault(k, {"id": hashlib.sha1("|".join(k).encode()).hexdigest()[:12], "artista": a, "nome": nome, "vezes": 0, "desde": u, "faixas": collections.Counter()})
        d["vezes"] += 1
        d["ultima"] = u
        d["faixas"][t] += 1
    for d in discos.values():
        nomes = {}
        for t, n in d["faixas"].most_common():  # "X" e "X (Remastered)" são a mesma
            nomes.setdefault(curto(t), [t, 0])[1] += n
        d["faixas"] = sorted(nomes.values(), key=lambda x: -x[1])
        d["nivel"] = nivel(d["vezes"])
        d["falta"] = next((x - d["vezes"] for x in NIVEIS if x > d["vezes"]), 0)
    return sorted(discos.values(), key=lambda d: (-d["vezes"], -d["ultima"]))


def capa(pear, d):
    """Uma música deste disco. A busca comum pode trazer a mesma música numa coletânea, com outra capa."""
    a, nome = curto(d["artista"]), curto(d["nome"])
    try:
        for t in dict.fromkeys((d["nome"], d["faixas"][0][0])):
            for v, _, resto in dj.resultados(pear.req("POST", "/api/v1/search", {"query": f"{d['artista']} {t}", "params": dj.SO_MUSICAS})):
                partes = [curto(x) for x in resto.split(" • ")]
                if nome in partes[1:] and a in partes[0]:
                    return v
    except Exception:  # sem capa não é motivo para perder a estante
        pass
    return retro.capa(pear, d["artista"], d["faixas"][0][0])


class Estante:
    def __init__(self, h, arq=None):
        self.h, self.arq, self.buscando = list(h), arq, threading.Lock()
        self.semcapa, self.capas = set(), {}
        try:
            self.capas = json.loads(arq.read_text(encoding="utf-8"))
        except (AttributeError, OSError, ValueError):
            pass

    def discos(self):
        return [d for d in montar(list(self.h)) if d["nivel"] >= 0]

    def ouviu(self, artista, musica, disco):
        """Texto do aviso se esta escuta fez o disco subir de nível, ou vazio."""
        self.h.append([int(time.time()), artista, musica, disco or ""])
        t = curto(retro.limpar(artista, musica))
        d = next(d for d in montar(list(self.h)) if curto(d["artista"]) == curto(artista) and any(curto(x) == t for x, _ in d["faixas"]))
        return SUBIU[d["nivel"]].format(d["nome"]) if d["vezes"] in NIVEIS else ""

    def dados(self):
        v = self.discos()
        return {"niveis": NIVEIS, "buscando": self.buscando.locked(), "discos": [{**d, "capa": self.capas.get(d["id"], ""), "faixas": d["faixas"][:8]} for d in v]}

    def buscar_capas(self, pear):
        """Uma por vez, em segundo plano. O que já achou fica guardado."""
        if not self.buscando.acquire(blocking=False):
            return
        try:
            for d in self.discos():
                if d["id"] in self.capas or d["id"] in self.semcapa:
                    continue
                v = capa(pear, d)
                if not v:
                    self.semcapa.add(d["id"])  # tenta de novo só na próxima vez que abrir o app
                    continue
                self.capas[d["id"]] = v
                if self.arq:
                    tmp = self.arq.with_suffix(".tmp")
                    tmp.write_text(json.dumps(self.capas), encoding="utf-8")
                    os.replace(tmp, self.arq)
        finally:
            self.buscando.release()


def teste():
    dia = int(dt.datetime(2026, 12, 1).timestamp())
    h = [[dia + i, "The Clash", "Hateful", "London Calling" if i % 2 else ""] for i in range(4)] + [[dia + 10, "The Clash", "Clampdown (Remastered)", "London Calling (Remastered)"]]
    h += [[dia + 20 + i, "米津玄師", "Lemon", ""] for i in range(3)] + [[dia + 30, "X", "uma vez", "Y"]]
    v = montar(h)
    assert (v[0]["nome"], v[0]["vezes"], v[0]["nivel"], v[0]["falta"]) == ("London Calling", 5, 0, 1), v[0]
    assert v[0]["faixas"][0] == ["Hateful", 4] and v[1]["nome"] == "Lemon" and v[2]["nivel"] == -1
    e = Estante(h)
    assert [d["nome"] for d in e.discos()] == ["London Calling", "Lemon"]
    assert e.ouviu("The Clash", "Hateful", "") == "London Calling ganhou vinil colorido na sua estante"
    assert e.ouviu("The Clash", "Hateful", "") == ""
    e.ouviu("X", "uma vez", "Y"); assert e.ouviu("X", "uma vez", "Y") == "Y entrou na sua estante"
    assert [nivel(n) for n in (2, 3, 6, 12, 25, 50, 900)] == [-1, 0, 1, 2, 3, 4, 4]
    class Pear:
        def buscar(self, a, t): return "" if a == "X" else "id" + a[:1]
        def req(self, *a): return {}
    e.buscar_capas(Pear()); assert e.dados()["discos"][0]["capa"] == "idT" and len(e.semcapa) == 1 and not e.dados()["buscando"]
    assert Estante([]).dados()["discos"] == []
    print("estante ok")


if __name__ == "__main__":
    teste()
