"""Retrospectiva: guarda uma cópia do seu histórico do Last.fm e tira dela os números do mês ou do ano.
Rodar este arquivo só executa o teste da lógica."""
import collections, concurrent.futures, datetime as dt, json, os, re, threading
import dj

ARQ = dj.TOKEN.parent / "escutas.json"
TRAVA = threading.Lock()
MESES = "janeiro fevereiro março abril maio junho julho agosto setembro outubro novembro dezembro".split()
DIAS = "segunda terça quarta quinta sexta sábado domingo".split()
FORA = {"seen live", "favorites", "favourite", "favorite", "love", "awesome", "beautiful", "male vocalists", "female vocalists", "all", "usa", "american", "british"}


def historico(fm):
    """[[quando, artista, música, disco]], do mais antigo ao mais novo. Só baixa o que ainda não tem."""
    with TRAVA:
        try:
            salvo = json.loads(ARQ.read_text(encoding="utf-8"))
            h = salvo["escutas"] if salvo["usuario"] == fm.user else []
        except (OSError, ValueError, KeyError):
            h = []
        novas, pag, total = [], 1, 1
        while pag <= total:
            r = fm.get("user.getRecentTracks", user=fm.user, limit=200, page=pag, **{"from": h[-1][0] + 1 if h else 1}).get("recenttracks")
            if r is None:
                raise RuntimeError("O Last.fm não respondeu. Tente de novo daqui a pouco.")
            total = int(r["@attr"]["totalPages"])
            t = r.get("track", [])
            novas += [[int(x["date"]["uts"]), x["artist"]["#text"], x["name"], x["album"]["#text"]]
                      for x in (t if isinstance(t, list) else [t]) if "date" in x]  # sem data = tocando agora
            pag += 1
        if novas:
            h += sorted(novas)
            tmp = ARQ.with_suffix(".tmp")
            tmp.write_text(json.dumps({"usuario": fm.user, "escutas": h}, ensure_ascii=False), encoding="utf-8")
            os.replace(tmp, ARQ)
        return h


def periodo(nome, hoje):
    """(início, fim, título)"""
    if nome == "ano":
        return dt.date(hoje.year, 1, 1), dt.date(hoje.year + 1, 1, 1), str(hoje.year)
    ini = hoje.replace(day=1)
    if nome == "passado":
        fim, ini = ini, (ini - dt.timedelta(days=1)).replace(day=1)
    else:
        fim = (ini + dt.timedelta(days=32)).replace(day=1)
    return ini, fim, MESES[ini.month - 1]


def limpar(artista, musica):
    """Tira do título o que não é nome de música: 'Fulano - Nome (Official Video)' vira 'Nome'."""
    n = re.sub(r"\s*[(\[][^)\]]*\b(video|vídeo|official|oficial|audio|áudio|lyrics?|visualizer|theme|4k|hd)\b[^)\]]*[)\]]", "", musica, flags=re.I)
    a, sep, resto = n.partition(" - ")
    junto = lambda x: dj.norm(x).replace(" ", "")  # "Vicke Blanka" e "Vickeblanka"
    return (resto if sep and junto(a) == junto(artista) and resto.strip() else n).strip() or musica


def contar(h, ini, fim, duracoes=None):
    """Todos os números que saem só do histórico."""
    duracoes = duracoes or {}
    com_data = [(dt.datetime.fromtimestamp(u), a, m) for u, a, m, _ in h]
    p = [x for x in com_data if ini <= x[0].date() < fim]
    if not p:
        return None
    nome_a, nome_m, artistas, musicas = {}, {}, collections.Counter(), collections.Counter()
    for _, a, m in p:
        ka, km = dj.norm(a) or a, (dj.norm(a) or a, dj.norm(limpar(a, m)) or m)
        nome_a.setdefault(ka, a); nome_m.setdefault(km, (a, limpar(a, m)))
        artistas[ka] += 1; musicas[km] += 1
    horas, dias, semana = [0] * 24, collections.Counter(), [0] * 7
    for d, *_ in p:
        horas[d.hour] += 1; semana[d.weekday()] += 1; dias[d.date()] += 1
    seguidos = melhor = 0
    d = min(dias)
    while d <= max(dias):
        seguidos = seguidos + 1 if d in dias else 0
        melhor = max(melhor, seguidos); d += dt.timedelta(days=1)
    media = sorted(duracoes.values())[len(duracoes) // 2] if duracoes else 200
    seg = sum(duracoes.get((dj.norm(a), dj.norm(m)), media) for _, a, m in p)
    antes = {dj.norm(a) or a for x, a, _ in com_data if x.date() < ini}
    novos = [k for k, _ in artistas.most_common() if k not in antes] if antes else []
    dia, vezes = dias.most_common(1)[0]
    return {"tocadas": len(p), "horas_total": round(seg / 3600), "n_artistas": len(artistas), "n_musicas": len(musicas),
            "artistas": [{"nome": nome_a[k], "vezes": n} for k, n in artistas.most_common(5)],
            "musicas": [{"artista": nome_m[k][0], "nome": nome_m[k][1], "vezes": n} for k, n in musicas.most_common(5)],
            "tocar": [nome_m[k] for k, _ in musicas.most_common(15)],
            "horas": horas, "dia_semana": DIAS[semana.index(max(semana))], "perfil": perfil(horas, len(musicas) / len(p)),
            "dia": f"{dia.day} de {MESES[dia.month - 1]}", "dia_vezes": vezes, "seguidos": melhor, "dias_ativos": len(dias),
            "novos": [nome_a[k] for k in novos[:5]], "n_novos": len(novos),
            "desde": f"{p[0][0].day} de {MESES[p[0][0].month - 1]}" if not antes and p[0][0].date() > ini else ""}


def perfil(horas, variedade):
    parte = ("da madrugada", "da manhã", "da tarde", "da noite")[horas.index(max(horas)) // 6]
    return ("Explorador" if variedade > .6 else "Fã fiel" if variedade < .3 else "Ouvinte") + " " + parte


def generos(fm, artistas):
    pesos = collections.Counter()
    proprios = {dj.norm(a["nome"]) for a in artistas}
    with concurrent.futures.ThreadPoolExecutor(4) as ex:
        for a, r in zip(artistas, ex.map(lambda a: fm.get("artist.getTopTags", artist=a["nome"], autocorrect=1), artistas)):
            tags = [t for t in r.get("toptags", {}).get("tag", []) if t["name"].lower() not in FORA and dj.norm(t["name"]) not in proprios and not re.search(r"\d", t["name"])][:4]
            for t in tags:
                pesos[t["name"].lower()] += a["vezes"] * int(t["count"]) / 100
    return [g for g, _ in pesos.most_common(5)]


def capa(pear, artista, musica):
    try:
        certo = pear.buscar(artista, musica)
        if certo:
            return certo
        junto = lambda x: dj.norm(x).replace(" ", "")
        for filtro in ({"params": dj.SO_MUSICAS}, {}):  # é só a capa: aceita outra música do mesmo artista ou o mesmo título noutro canal
            for v, titulo, resto in dj.resultados(pear.req("POST", "/api/v1/search", {"query": f"{artista} {musica}", **filtro})):
                if (junto(artista) and junto(artista) in junto(resto)) or (junto(musica) and junto(musica) in junto(titulo)):
                    return v
        return ""
    except Exception:  # sem capa não é motivo para perder a retrospectiva
        return ""


def montar(fm, pear, nome, hoje=None):
    ini, fim, titulo = periodo(nome, hoje or dt.date.today())
    h = historico(fm)
    dur = {}
    for t in fm.get("user.getTopTracks", user=fm.user, period="12month", limit=1000).get("toptracks", {}).get("track", []):
        if int(t.get("duration") or 0) > 30:
            dur[dj.norm(t["artist"]["name"]), dj.norm(t["name"])] = int(t["duration"])
    r = contar(h, ini, fim, dur)
    if not r:
        return {"titulo": titulo, "vazio": True}
    r.update(titulo=titulo, ano=ini.year, tipo="ano" if nome == "ano" else "mes")
    r["generos"] = generos(fm, r["artistas"])
    # capas: vêm do próprio YT Music; a do artista é a da música dele que você mais ouviu
    do_artista = []
    for a in r["artistas"]:
        m = next((m for m in r["musicas"] if m["artista"] == a["nome"]), None)
        c = collections.Counter(x[2] for x in h if x[1] == a["nome"]).most_common(1)
        do_artista.append((a["nome"], m["nome"] if m else limpar(a["nome"], c[0][0]) if c else ""))
    pedidos = [(m["artista"], m["nome"]) for m in r["musicas"]] + do_artista

    ids = {}
    for p in pedidos:  # uma por vez: o app mistura as respostas de buscas simultâneas
        if p not in ids:
            ids[p] = capa(pear, *p)
    for alvo, p in zip(r["musicas"] + r["artistas"], pedidos):
        alvo["id"] = ids[p]
    return r


def teste():
    t = lambda *a: int(dt.datetime(*a).timestamp())
    h = [[t(2026, 11, 30, 23, 0), "Laufey", "Antiga", ""], [t(2026, 12, 1, 0, 30), "Laufey", "Laufey - From The Start (Official Video)", ""],
         [t(2026, 12, 2, 1, 0), "LAUFEY", "From The Start", ""], [t(2026, 12, 4, 2, 0), "Novo", "X", ""]]
    ini, fim, nome = periodo("mes", dt.date(2026, 12, 24))
    assert (ini, fim, nome) == (dt.date(2026, 12, 1), dt.date(2027, 1, 1), "dezembro")
    assert periodo("passado", dt.date(2026, 1, 9))[:2] == (dt.date(2025, 12, 1), dt.date(2026, 1, 1))
    r = contar(h, ini, fim, {("laufey", "from the start"): 3600})
    assert r["tocadas"] == 3 and r["musicas"][0] == {"artista": "Laufey", "nome": "From The Start", "vezes": 2}
    assert r["novos"] == ["Novo"] and r["seguidos"] == 2 and r["horas"][:3] == [1, 1, 1] and r["desde"] == ""
    assert contar(h, dt.date(2026, 1, 1), dt.date(2027, 1, 1))["desde"] == "30 de novembro"
    assert contar(h, dt.date(2020, 1, 1), dt.date(2021, 1, 1)) is None
    assert limpar("A", "B (Ao Vivo)") == "B (Ao Vivo)"
    print("retro ok")


if __name__ == "__main__":
    teste()
