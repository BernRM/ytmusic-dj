"""O que o seu histórico diz sobre agora: o som de cada horário e os marcos (100ª vez, faz um ano...).
Rodar este arquivo só executa o teste da lógica."""
import collections, datetime as dt, math
import dj, retro

MARCOS = (10, 25, 50, 100, 150, 200, 300, 400, 500, 750, 1000, 1500, 2000)
PARTES = ("madrugada", "manhã", "tarde", "noite")
chave_a = lambda a: dj.norm(a) or a.lower().strip()  # norm apaga nomes em japonês
chave_m = lambda a, t: (chave_a(a), dj.norm(t) or t.lower().strip())


class Momento:
    def __init__(self, escutas):
        self.h = [(dt.datetime.fromtimestamp(q), a, retro.limpar(a, t)) for q, a, t, *_ in escutas]
        self.artistas = collections.Counter(chave_a(a) for _, a, _ in self.h)
        self.musicas = collections.Counter(chave_m(a, t) for _, a, t in self.h)
        self.inicio, self.nomes = {}, {}
        for q, a, _ in self.h:
            self.inicio.setdefault(chave_a(a), q.date())
            self.nomes[chave_a(a)] = a
        self.ditos = set()

    # ----- som do horário -----
    def pesos(self, agora):
        """Peso de cada escuta: quanto mais perto deste horário, maior; dia útil e fim de semana contam separado."""
        for q, a, t in self.h:
            d = abs(q.hour + q.minute / 60 - agora.hour - agora.minute / 60)
            yield math.exp(-(min(d, 24 - d) / 1.8) ** 2 / 2) * (1 if (q.weekday() > 4) == (agora.weekday() > 4) else .6), a, t

    def fatores(self, agora):
        """Quanto cada artista combina com este horário: 1 é o normal dele, até 3 é bem mais, até 0.5 é bem menos."""
        soma, total = collections.Counter(), 0
        for p, a, _ in self.pesos(agora):
            soma[chave_a(a)] += p
            total += p
        if not total:
            return {}
        n, k = len(self.h), 8  # k segura conclusões tiradas de poucas escutas
        return {a: max(.5, min(3, (soma[a] + k * c / n) / (total + k) / (c / n))) for a, c in list(self.artistas.items())}

    def faixas(self, agora, n=60):
        soma, nome, f = collections.Counter(), {}, self.fatores(agora)
        for p, a, t in self.pesos(agora):
            soma[chave_m(a, t)] += p * f.get(chave_a(a), 1)
            nome[chave_m(a, t)] = (a, t)
        return [nome[k] for k, _ in soma.most_common(n)]

    def resumo(self, agora):
        f, soma = self.fatores(agora), collections.Counter()
        for p, a, _ in self.pesos(agora):
            soma[chave_a(a)] += p * f.get(chave_a(a), 1)
        return {"parte": PARTES[agora.hour // 6], "artistas": [self.nomes[k] for k, _ in soma.most_common() if self.artistas[k] >= 6 and k not in dj.GENEROS][:3], "falta": self.falta(agora)}

    # ----- marcos -----
    def falta(self, agora):
        """O marco mais perto de chegar, entre os artistas das últimas duas semanas."""
        perto = []
        for a in {chave_a(a) for q, a, _ in self.h if (agora - q).days < 14}:
            alvo = next((m for m in MARCOS if m > self.artistas[a]), None)
            if alvo and alvo >= 25 and alvo - self.artistas[a] <= 5:
                perto.append((alvo - self.artistas[a], -alvo, a))
        if not perto:
            return ""
        d, alvo, a = min(perto)
        return f"{'Falta' if d == 1 else 'Faltam'} {d} para a {-alvo}ª vez ouvindo {self.nomes[a]}"

    def marco(self, artista, musica, hoje):
        """Texto do marco que esta escuta completa, ou vazio. Cada um só aparece uma vez."""
        a, m = chave_a(artista), chave_m(artista, retro.limpar(artista, musica))
        na, nm, ini = self.artistas[a] + 1, self.musicas[m] + 1, self.inicio.get(a)
        meses = (hoje.year - ini.year) * 12 + hoje.month - ini.month if ini and ini.day == hoje.day else 0
        tempo = f"{meses} {'mês' if meses == 1 else 'meses'}" if meses % 12 else f"{meses // 12} {'ano' if meses == 12 else 'anos'}"
        for vale, k, texto in ((na in MARCOS, (a, na), f"{na}ª vez ouvindo {self.nomes.get(a, artista)}"),
                               (nm in MARCOS, (m, nm), f"{nm}ª vez ouvindo {retro.limpar(artista, musica)}"),
                               (meses > 0 and na > 5, (a, hoje), f"Faz {tempo} que você descobriu {self.nomes.get(a, artista)}")):
            if vale and k not in self.ditos:
                self.ditos.add(k)
                return texto
        return ""

    def ouviu(self, artista, musica, agora):
        t = retro.limpar(artista, musica)
        self.artistas[chave_a(artista)] += 1
        self.musicas[chave_m(artista, t)] += 1
        self.inicio.setdefault(chave_a(artista), agora.date())
        self.nomes.setdefault(chave_a(artista), artista)
        self.h.append((agora, artista, t))  # por último: outra linha de execução pode estar lendo


def teste():
    t = lambda *a: int(dt.datetime(*a).timestamp())
    h = [[t(2026, 11, d, 9, 0), "Miles", f"manhã {d}", ""] for d in range(2, 25)] + [[t(2026, 11, d, 22, 0), "Punk", "noite", ""] for d in range(2, 26)]
    m = Momento(h)
    manha, noite = dt.datetime(2026, 11, 26, 9, 30), dt.datetime(2026, 11, 26, 23, 30)
    assert m.fatores(manha)["miles"] > 1.4 > .7 > m.fatores(manha)["punk"]
    assert m.fatores(noite)["punk"] > 1.4 and m.faixas(noite)[0] == ("Punk", "noite")
    assert m.resumo(manha)["parte"] == "manhã" and m.resumo(manha)["artistas"][0] == "Miles"
    assert m.resumo(manha)["falta"] == "Falta 1 para a 25ª vez ouvindo Punk"
    assert m.marco("Punk", "noite", manha.date()) == "25ª vez ouvindo Punk"
    assert m.marco("Punk", "noite", manha.date()) == "25ª vez ouvindo noite"
    assert m.marco("Punk", "noite", manha.date()) == ""  # não repete
    assert m.marco("Miles", "x", dt.date(2026, 12, 2)) == "Faz 1 mês que você descobriu Miles"
    assert m.marco("Miles", "x", dt.date(2027, 11, 2)) == "Faz 1 ano que você descobriu Miles"
    m.ouviu("Punk", "noite", noite); assert m.artistas["punk"] == 25
    m.ouviu("米津玄師", "Lemon", noite); assert m.artistas["米津玄師"] == 1
    assert Momento([]).fatores(manha) == {} and Momento([]).resumo(manha)["artistas"] == []
    print("momento ok")


if __name__ == "__main__":
    teste()
