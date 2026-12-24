"""Cérebro do DJ: gosto (Last.fm), player (Pear Desktop), escolha das músicas e voz.
O painel é o painel.py. Rodar este arquivo só executa o teste da lógica."""
import datetime, difflib, hashlib, itertools, json, os, pathlib, random, re, subprocess, sys, threading, time
import unicodedata, urllib.error, urllib.parse, urllib.request

APPDATA = pathlib.Path(os.environ["APPDATA"])
TOKEN = APPDATA / "YTMusic DJ" / "token"
BLOCO = 4
SO_MUSICAS = "EgWKAQIIAWoKEAkQBRAKEAMQBA=="  # filtro "Músicas" da busca do YT Music


def norm(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    s = re.sub(r"\(.*?\)|\[.*?\]|\b(feat|ft)\b.*", " ", s)
    return " ".join(re.findall(r"[a-z0-9]+", s))


def chave(f):
    return norm(f[0]), norm(f[1])


# ---------- Last.fm ----------
class LastFM:
    def __init__(self):
        cfg = json.loads((APPDATA / "YouTube Music/config.json").read_text(encoding="utf-8"))
        self.c = cfg["plugins"]["scrobbler"]["scrobblers"]["lastfm"]
        self.user = self.get("user.getInfo", assinar=True).get("user", {}).get("name")
        if not self.user:
            raise RuntimeError("Last.fm desconectado: conecte de novo no plugin Scrobbler do YT Music.")

    def get(self, metodo, assinar=False, **p):
        p.update(method=metodo, api_key=self.c["apiKey"])
        if assinar:
            p["sk"] = self.c["sessionKey"]
            base = "".join(k + str(p[k]) for k in sorted(p)) + self.c["secret"]
            p["api_sig"] = hashlib.md5(base.encode()).hexdigest()
        p["format"] = "json"
        url = "https://ws.audioscrobbler.com/2.0/?" + urllib.parse.urlencode(p)
        try:
            with urllib.request.urlopen(url, timeout=12) as r:
                return json.load(r)
        except (urllib.error.URLError, TimeoutError, json.JSONDecodeError):
            return {}

    def top_faixas(self, periodo, n=100):
        r = self.get("user.getTopTracks", user=self.user, period=periodo, limit=n)
        return [(t["artist"]["name"], t["name"]) for t in r.get("toptracks", {}).get("track", [])]

    def top_artistas(self, periodo, n=50):
        r = self.get("user.getTopArtists", user=self.user, period=periodo, limit=n)
        return [(a["name"], int(a["playcount"])) for a in r.get("topartists", {}).get("artist", [])]

    def recentes(self, n=60):
        r = self.get("user.getRecentTracks", user=self.user, limit=n)
        return [(t["artist"]["#text"], t["name"]) for t in r.get("recenttracks", {}).get("track", [])]

    def parecidos(self, artista, n=20):
        r = self.get("artist.getSimilar", artist=artista, limit=n, autocorrect=1)
        return [a["name"] for a in r.get("similarartists", {}).get("artist", [])]

    def faixas_de(self, artista, n=8):
        r = self.get("artist.getTopTracks", artist=artista, limit=n, autocorrect=1)
        return [(t["artist"]["name"], t["name"]) for t in r.get("toptracks", {}).get("track", [])]


# ---------- Pear Desktop ----------
class Pear:
    base = "http://127.0.0.1:26538"
    trava_busca = threading.Lock()  # o app troca as respostas de buscas simultâneas

    def __init__(self):
        self.token = TOKEN.read_text() if TOKEN.exists() else None
        try:
            if not self.token or self.req("GET", "/api/v1/volume") is None:
                self.autorizar()
        except urllib.error.URLError:
            raise RuntimeError("Não achei o YT Music. Abra o app com o plugin API Server ligado.")

    def autorizar(self):
        print("Clique em permitir na janela que apareceu no YT Music...")
        self.token = None
        r = self.req("POST", "/auth/ytmusic-dj", espera=120)
        if not r:
            raise RuntimeError("O YT Music não autorizou o DJ.")
        self.token = r["accessToken"]
        TOKEN.parent.mkdir(exist_ok=True)
        TOKEN.write_text(self.token)

    def req(self, metodo, rota, corpo=None, espera=15):
        if rota == "/api/v1/search":
            with self.trava_busca:
                return self.enviar(metodo, rota, corpo, espera)
        return self.enviar(metodo, rota, corpo, espera)

    def enviar(self, metodo, rota, corpo, espera):
        h = {"Content-Type": "application/json"}
        if self.token:
            h["Authorization"] = "Bearer " + self.token
        dados = json.dumps(corpo).encode() if corpo is not None else None
        q = urllib.request.Request(self.base + rota, dados, h, method=metodo)
        try:
            with urllib.request.urlopen(q, timeout=espera) as r:
                t = r.read()
                return json.loads(t) if t else {}
        except urllib.error.HTTPError as e:
            if e.code in (401, 403):
                return None
            raise

    def musica(self):
        return self.req("GET", "/api/v1/song") or {}

    def volume(self, v=None):
        """Posição do slider. O GET da API usa outra escala, então lê o valor salvo pelo plugin precise-volume."""
        if v is None:
            try:
                cfg = json.loads((APPDATA / "YouTube Music/config.json").read_text(encoding="utf-8"))
                return cfg["plugins"]["precise-volume"]["savedVolume"]
            except (OSError, ValueError, KeyError):
                return None
        self.req("POST", "/api/v1/volume", {"volume": v})

    def tamanho_fila(self):
        return len((self.req("GET", "/api/v1/queue") or {}).get("items", []))

    def buscar(self, artista, titulo):
        for filtro in ({"params": SO_MUSICAS}, {}):  # sem filtro acha o que só existe como vídeo
            r = self.req("POST", "/api/v1/search", {"query": f"{artista} {titulo}", **filtro})
            vid = escolher(resultados(r), artista, titulo)
            if vid:
                return vid
        return None

    def tocar_a_seguir(self, ids):
        for i in reversed(ids):  # cada uma entra logo após a atual
            antes = self.tamanho_fila()
            self.req("POST", "/api/v1/queue", {"videoId": i, "insertPosition": "INSERT_AFTER_CURRENT_VIDEO"})
            for _ in range(20):  # a inserção é assíncrona: espera aparecer na fila
                time.sleep(0.25)
                if self.tamanho_fila() > antes:
                    break

    def proxima(self):
        self.req("POST", "/api/v1/next")


def resultados(no):
    """Extrai (videoId, título, resto do texto) da resposta crua da busca."""
    if isinstance(no, list):
        for x in no:
            yield from resultados(x)
    elif isinstance(no, dict):
        item = no.get("musicResponsiveListItemRenderer")
        if item:
            cols = [
                "".join(t.get("text", "") for t in
                        c.get("musicResponsiveListItemFlexColumnRenderer", {}).get("text", {}).get("runs", []))
                for c in item.get("flexColumns", [])
            ]
            vid = item.get("playlistItemData", {}).get("videoId")
            if vid and cols:
                yield vid, cols[0], " ".join(cols[1:])
        else:
            for x in no.values():
                yield from resultados(x)


def escolher(itens, artista, titulo):
    """Só aceita resultado do artista certo com título parecido."""
    a, t = norm(artista), norm(titulo)
    for vid, tit, resto in itens:
        n = norm(tit)
        parecido = n == t or difflib.SequenceMatcher(None, n, t).ratio() > 0.75
        if a and n and a in norm(resto) and parecido:
            return vid
    return None


# ---------- Escolha das músicas ----------
class Curador:
    def __init__(self, fm, rnd=None, gosto=None):
        self.fm, self.rnd, self.gosto = fm, rnd or random.Random(), gosto or Gosto()
        self.mes = fm.top_faixas("1month")
        self.sempre = fm.top_faixas("overall", 300)
        self.artistas = fm.top_artistas("overall", 300)
        self.conhecidos = {norm(a) for a, _ in self.artistas}
        self.usadas = {chave(f) for f in fm.recentes()}
        self.vez, self.momento = 0, None  # momento: o que você costuma ouvir em cada horário
        self.agora = {}

    def filtrar(self, faixas, n, por_artista=1, livre=False):
        saida, conta, versoes = [], {}, set()
        for f in faixas:
            k = chave(f)
            base = k[0], norm(f[1].split(" - ")[0])  # "X" e "X - Slowed" são a mesma música
            if not k[1] or k in self.usadas or base in versoes or conta.get(k[0], 0) >= por_artista or self.gosto.evita(f, livre):
                continue
            conta[k[0]] = conta.get(k[0], 0) + 1
            self.usadas.add(k)
            versoes.add(base)
            saida.append(f)
            if len(saida) == n:
                break
        return saida

    def embaralhar(self, x):
        """Sorteio em que o que você curte tende a vir antes."""
        return sorted(x, key=lambda i: -self.rnd.random() ** (1 / self.peso(i)))

    def peso(self, x):
        return self.gosto.peso(x) * self.agora.get(norm(x if isinstance(x, str) else x[0]), 1)

    def semente(self):
        nomes, pesos = zip(*self.artistas[:40])
        return self.rnd.choices(nomes, [p * self.peso(n) for n, p in zip(nomes, pesos)])[0]

    def novidades(self, semente, n):
        novos = [a for a in self.fm.parecidos(semente, 30) if norm(a) not in self.conhecidos]
        faixas = []
        for a in self.embaralhar(novos)[: n + 2]:
            faixas += self.embaralhar(self.fm.faixas_de(a, 5))[:2]
        return self.filtrar(faixas, n)

    def do_artista(self, artista, n, livre=False):
        faixas = self.embaralhar(self.fm.faixas_de(artista, 12))[: max(2, n // 3)]
        for a in self.embaralhar(self.fm.parecidos(artista, 15))[:n]:
            faixas += self.embaralhar(self.fm.faixas_de(a, 5))[:2]
        return self.filtrar(faixas, n, por_artista=max(2, n // 6), livre=livre)

    def bloco(self, n, tipo=None):
        """Devolve (clima, fala, faixas). Sem tipo, alterna os climas."""
        hora = datetime.datetime.now()
        self.agora = self.momento.fatores(hora) if self.momento else {}
        for tentativa in range(12):
            if tentativa or not tipo:
                tipo = CLIMAS[self.vez % len(CLIMAS)]
                self.vez += 1
            s, extra = self.semente(), ""
            if tipo == "mes":
                fx = self.filtrar(self.embaralhar(self.mes[:50]), n)
            elif tipo == "agora":
                fx = self.filtrar(self.embaralhar(self.momento.faixas(hora) if self.momento else []), n)
            elif tipo == "novas":
                fx = self.novidades(s, n)
            elif tipo == "antigas":
                do_mes = {chave(f) for f in self.mes}
                fx = self.filtrar(self.embaralhar(f for f in self.sempre if chave(f) not in do_mes), n)
            else:
                fx = self.do_artista(s, n)
                vezes = dict(self.artistas).get(s, 0)
                if vezes >= 5:
                    extra = f" Você já ouviu {s} {vezes} vezes."
            if len(fx) >= 2:
                return tipo, self.rnd.choice(FALAS[tipo]).format(s=s) + extra, fx
        return None, "", []

    def radio(self, artista, titulo, n):
        """Na linha de uma música: metade de artistas que você já ouve, metade novidade."""
        r = self.fm.get("track.getSimilar", artist=artista, track=titulo, limit=100, autocorrect=1)
        todas = [(t["artist"]["name"], t["name"]) for t in r.get("similartracks", {}).get("track", [])][:60]
        self.usadas.add(chave((artista, titulo)))
        novas = self.filtrar(self.embaralhar(f for f in todas if norm(f[0]) not in self.conhecidos), n - n // 2)
        suas = self.filtrar(self.embaralhar(f for f in todas if norm(f[0]) in self.conhecidos), n - len(novas), 2)
        faixas = [f for par in itertools.zip_longest(suas, novas) for f in par if f]
        if len(faixas) < n:  # música pouco conhecida: vai pelo artista e, se nem ele tiver parecidos, pelo estilo
            faixas += self.do_artista(artista, n - len(faixas), livre=True)
        if len(faixas) < n // 2:
            tags = self.fm.get("artist.getTopTags", artist=artista, autocorrect=1).get("toptags", {}).get("tag", [])
            for t in tags[:2]:
                faixas += self.filtrar(self.embaralhar(self.da_tag(t["name"])), n - len(faixas))
        return faixas[:n]

    def da_tag(self, tag):
        r = self.fm.get("tag.getTopTracks", tag=tag, limit=100)
        return [(t["artist"]["name"], t["name"]) for t in r.get("tracks", {}).get("track", [])]

    def pedido(self, texto, n):
        """Gênero conhecido vira busca por tag; o resto é tratado como artista."""
        tag = GENEROS.get(norm(texto))
        if tag:
            return self.filtrar(self.embaralhar(self.da_tag(tag)), n)
        return self.do_artista(texto, n, livre=True)  # você pediu: não filtra artista


CLIMAS = ("agora", "mes", "novas", "antigas", "artista")
FALAS = {
    "agora": ["Nesse horário você costuma ir por aqui.", "Já conheço sua rotina: separei o som dessa hora.", "Seu som de sempre pra essa hora do dia."],
    "mes": ["Bora com o que você mais tem ouvido ultimamente.", "Essas não saem do seu fone esse mês.",
            "Vamos no seguro: as suas favoritas do momento."],
    "novas": ["Hora de descobrir coisa nova. Separei isso porque você curte {s}.",
              "Se você gosta de {s}, tem boas chances de gostar dessas.", "Saindo da bolha, mas nem tanto: partindo de {s}."],
    "antigas": ["Lembra dessas? Faz um tempinho que você não ouve.", "Vou desenterrar umas suas que ficaram pra trás.",
                "Um pouco de saudade agora."],
    "artista": ["Agora um clima mais {s}, e uns sons na mesma linha.", "Bloco especial: {s} e companhia.",
                "Puxando pro lado de {s} agora."],
}
GENEROS = {norm(k): v for k, v in {
    "rock": "rock", "rock clássico": "classic rock", "indie": "indie", "jazz": "jazz", "bossa nova": "bossa nova",
    "bossa": "bossa nova", "mpb": "mpb", "samba": "samba", "pagode": "pagode", "sertanejo": "sertanejo", "funk": "baile funk",
    "phonk": "phonk", "lofi": "lo-fi", "lo-fi": "lo-fi", "pop": "pop", "rap": "rap", "hip hop": "hip-hop", "trap": "trap",
    "metal": "metal", "punk": "punk", "eletrônica": "electronic", "house": "house", "techno": "techno", "soul": "soul",
    "r&b": "rnb", "blues": "blues", "reggae": "reggae", "clássica": "classical", "anime": "anime", "j-pop": "j-pop",
    "k-pop": "k-pop", "triste": "sad", "relax": "chill", "calma": "chill", "treino": "workout", "festa": "party",
    "foco": "instrumental", "natal": "christmas", "anos 80": "80s", "anos 90": "90s", "anos 2000": "00s"}.items()}


# ---------- Voz ----------
VOZ_NEURAL = "pt-BR-AntonioNeural"  # ou pt-BR-FranciscaNeural


def sintetizar(texto):
    """Gera a fala neural e devolve o mp3; None se estiver sem internet ou sem edge-tts."""
    try:
        import asyncio
        import edge_tts
        arq = TOKEN.parent / "fala.mp3"
        asyncio.run(asyncio.wait_for(edge_tts.Communicate(texto, VOZ_NEURAL, rate="+6%").save(str(arq)), 12))
        return arq
    except Exception as e:  # serviço não oficial: qualquer falha cai na voz do Windows
        print("voz neural indisponível:", type(e).__name__)
        return None


def falar(texto, arq=None, volume=60):
    if arq:
        cmd = ["ffplay", "-nodisp", "-autoexit", "-loglevel", "quiet", "-volume", str(volume), str(arq)]
    else:
        cmd = ["powershell.exe", "-NoProfile", "-Command",
               "Add-Type -AssemblyName System.Speech; $v=New-Object System.Speech.Synthesis.SpeechSynthesizer;"
               "$v.SelectVoiceByHints('NotSet','NotSet',0,[Globalization.CultureInfo]'pt-BR');"
               "$v.Volume=[int]$env:DJ_VOL; $v.Speak($env:DJ_FALA)"]
    subprocess.run(cmd, env={**os.environ, "DJ_FALA": texto, "DJ_VOL": str(volume)}, timeout=40,
                   stdin=subprocess.DEVNULL, creationflags=subprocess.CREATE_NO_WINDOW)


class Volume:
    """Único dono do slider: junta o seu volume com as reduções da fala e do jogo."""
    def __init__(self, pear, arq):
        self.pear, self.arq, self.trava = pear, arq, threading.RLock()
        self.fala, self.jogo, self.mexi = False, 1.0, 0
        self.aplicado = self.base = pear.volume()
        try:  # app fechado no meio de um round: recupera o seu volume de verdade
            salvo = json.loads(arq.read_text())
            if salvo["aplicado"] == self.aplicado:
                self.base = salvo["base"]
        except (OSError, ValueError, KeyError):
            pass
        self.aplicar()

    def fator(self):
        return (0.6 if self.fala else 1) * self.jogo

    def conferir(self):
        """Se você mexeu no volume, passa a valer o seu."""
        with self.trava:
            atual = self.pear.volume()
            if atual is not None and atual != self.aplicado and time.time() - self.mexi > 3:
                self.base, self.aplicado = min(100, round(atual / self.fator())), atual

    def aplicar(self):
        with self.trava:
            if not self.base:
                return
            de, alvo = self.aplicado, max(1, round(self.base * self.fator()))
            if de == alvo:
                return
            self.arq.write_text(json.dumps({"base": self.base, "aplicado": alvo}))
            for p in (0.25, 0.5, 0.75, 1):
                self.pear.volume(round(de + (alvo - de) * p))
                time.sleep(0.1)
            self.aplicado, self.mexi = alvo, time.time()

    def mudar(self, **k):
        with self.trava:
            self.conferir()
            for nome, v in k.items():
                setattr(self, nome, v)
            self.aplicar()


def falar_por_cima(vol, texto, arq=None, volume=60):
    vol.mudar(fala=True)
    try:
        falar(texto, arq, volume)
    except (subprocess.TimeoutExpired, OSError) as e:
        print("fala falhou:", type(e).__name__)
    finally:
        vol.mudar(fala=False)


# ---------- Aprendizado ----------
class Gosto:
    """Notas por artista e por música, de -6 a 6, a partir do que você pula, ouve e curte."""
    PONTOS = {"pulou": -1, "ouviu": 0.5, "curtiu": 2, "descurtiu": -3}

    def __init__(self, arq=None):
        self.arq, self.d = arq, {"artistas": {}, "faixas": {}, "nomes": {}}
        try:
            self.d.update(json.loads(arq.read_text(encoding="utf-8")))
        except (OSError, ValueError, AttributeError):
            pass

    def anotar(self, faixa, *eventos):
        a, t = chave(faixa)
        if not eventos or not a:
            return
        pontos = sum(self.PONTOS[e] for e in eventos)
        for grupo, k in (("artistas", a), ("faixas", f"{a}|{t}")):
            self.d[grupo][k] = max(-6, min(6, self.d[grupo].get(k, 0) + pontos))
        self.d["nomes"][a] = faixa[0]
        if self.arq:
            tmp = self.arq.with_suffix(".tmp")
            tmp.write_text(json.dumps(self.d, ensure_ascii=False), encoding="utf-8")
            tmp.replace(self.arq)

    def peso(self, x):
        a = norm(x if isinstance(x, str) else x[0])
        return 1.25 ** self.d["artistas"].get(a, 0)

    def evita(self, faixa, livre=False):
        a, t = chave(faixa)
        return self.d["faixas"].get(f"{a}|{t}", 0) <= -2 or (not livre and self.d["artistas"].get(a, 0) <= -3)

    def resumo(self):
        o = sorted(self.d["artistas"].items(), key=lambda x: -x[1])
        nome = lambda k: self.d["nomes"].get(k, k)
        return {"curte": [nome(k) for k, v in o if v >= 1][:4], "evita": [nome(k) for k, v in o[::-1] if v <= -2][:4]}

    def zerar(self):
        self.d = {"artistas": {}, "faixas": {}, "nomes": {}}
        if self.arq:
            self.arq.unlink(missing_ok=True)


def avaliar(ouvido, duracao, estado_antes, estado_depois):
    """Traduz como a música terminou em eventos para o Gosto."""
    ev = []
    if estado_depois != estado_antes:
        ev += {"LIKE": ["curtiu"], "DISLIKE": ["descurtiu"]}.get(estado_depois, [])
    if duracao and ouvido >= duracao * 0.7:
        ev.append("ouviu")
    elif 2 <= ouvido < 25 and "descurtiu" not in ev and "curtiu" not in ev:
        ev.append("pulou")
    return ev


# ---------- Listas ----------
def descobertas(cur):
    """25 novidades, fixas durante a semana."""
    ano, semana, _ = datetime.date.today().isocalendar()
    arq = TOKEN.parent / f"descobertas-{ano}-{semana:02}.json"
    if arq.exists():
        return [tuple(f) for f in json.loads(arq.read_text(encoding="utf-8"))]
    faixas = []
    for _ in range(15):
        faixas += cur.novidades(cur.semente(), min(4, 25 - len(faixas)))
        if len(faixas) >= 25:
            break
    if faixas:
        arq.parent.mkdir(exist_ok=True)
        arq.write_text(json.dumps(faixas, ensure_ascii=False), encoding="utf-8")
    return faixas


def teste():
    item = lambda v, t, r: {"musicResponsiveListItemRenderer": {
        "playlistItemData": {"videoId": v},
        "flexColumns": [{"musicResponsiveListItemFlexColumnRenderer": {"text": {"runs": [{"text": x}]}}} for x in (t, r)]}}
    r = {"a": [item("1", "Snowman", "Cover Band"), {"b": item("2", "Snowman (Remaster)", "Sia • Album")}]}
    assert escolher(resultados(r), "Sia", "Snowman") == "2"
    assert escolher(resultados(r), "Sia", "Chandelier") is None
    assert norm("Águas de Março (feat. X)") == "aguas de marco"

    class Falso:
        def top_faixas(self, p, n=0): return [("A", "um"), ("B", "dois")] if p == "1month" else [("A", "um"), ("C", "tres"), ("D", "quatro")]
        def top_artistas(self, p, n=0): return [("A", 30), ("B", 1)]
        def recentes(self, n=0): return [("B", "dois")]
        def parecidos(self, a, n=0): return ["B", "Novo", "Outro"]
        def faixas_de(self, a, n=0): return [(a, a + "1"), (a, a + "2")]
        def get(self, m, **k): return {"tracks": {"track": [{"artist": {"name": "J"}, "name": "jazz " + k["tag"]}]}}
    novo = lambda: Curador(Falso(), random.Random(1))
    c = novo()
    assert {a for a, _ in c.novidades("A", 4)} == {"Novo", "Outro"}  # nada de artista conhecido
    assert c.filtrar([("B", "dois"), ("A", "um"), ("A", "um")], 5) == [("A", "um")]  # sem recentes nem repetidas
    assert novo().bloco(4, "antigas")[0] == "antigas"
    assert {a for a, _ in novo().bloco(4, "antigas")[2]} == {"C", "D"}
    assert novo().pedido("Bossa", 3) == [("J", "jazz bossa nova")]

    class ComParecidas(Falso):
        def get(self, m, **k): return {"similartracks": {"track": [{"artist": {"name": a}, "name": a + "9"} for a in "ABXYZ"]}} if m == "track.getSimilar" else {}
    c = Curador(ComParecidas(), random.Random(1))
    fx = c.radio("Semente", "s", 4)
    assert len(fx) == 4 and {fx[0][0], fx[2][0]} == {"A", "B"} and not {fx[1][0], fx[3][0]} & {"A", "B"}  # intercala suas e novas
    c.agora = {"x": 3}
    assert c.peso("X") == 3 and c.peso(("Y", "y")) == 1

    g = Gosto()
    for _ in range(3):
        g.anotar(("C", "tres"), "pulou")
    g.anotar(("D", "quatro"), "curtiu")
    c = Curador(Falso(), random.Random(1), g)
    assert [a for a, _ in c.filtrar([("C", "outra"), ("D", "quatro")], 5)] == ["D"]  # artista pulado 3x sai
    assert g.resumo() == {"curte": ["D"], "evita": ["C"]}
    assert avaliar(10, 200, "INDIFFERENT", "INDIFFERENT") == ["pulou"]
    assert avaliar(190, 200, "INDIFFERENT", "LIKE") == ["curtiu", "ouviu"]
    assert avaliar(190, 200, "LIKE", "LIKE") == ["ouviu"] and avaliar(60, 200, "", "") == []

    class PearFalso:
        v = 40
        def volume(self, v=None):
            if v is None: return self.v
            self.v = v
    p, arq = PearFalso(), pathlib.Path(os.environ["TEMP"]) / "dj-teste-volume.json"
    arq.unlink(missing_ok=True)
    v = Volume(p, arq)
    v.mudar(jogo=0.5); assert p.v == 20
    v.mudar(fala=True); assert p.v == 12
    assert Volume(p, arq).base == 40 and p.v == 40  # reabriu no meio do round
    p.v = 12; v.mudar(fala=False, jogo=1.0); assert p.v == 40
    v.mudar(jogo=0.5); v.mexi = 0; p.v = 30; v.mudar(jogo=1.0); assert p.v == 60  # você aumentou durante o jogo
    arq.unlink(missing_ok=True)
    print("ok")


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8")
    teste()
