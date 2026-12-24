"""Painel do DJ: motor em segundo plano + página local aberta como janela de app."""
import ctypes, datetime, hmac, json, os, pathlib, queue, secrets, subprocess, sys, threading, time, urllib.error, urllib.parse
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import atualizar, conquistas, dj, estante, jogos, momento, partida, retro

PORTA = 26540
PASTA = pathlib.Path(__file__).parent
DADOS = dj.TOKEN.parent
APP = pathlib.Path.home() / "scoop/apps/pear-desktop/current/YouTube Music.exe"
CHAVE = secrets.token_urlsafe(24)
PAI = int(sys.argv[sys.argv.index("--embutido") + 1]) if "--embutido" in sys.argv else 0  # processo do YT Music


AJUSTES, SALVOS = DADOS / "ajustes.json", ("voz", "volvoz", "modojogo", "nivel")


def chave_gsi():
    """Senha fixa que o CS2 manda junto (fica no arquivo de integração dele)."""
    arq = DADOS / "gsi.token"
    if not arq.exists():
        arq.write_text(secrets.token_urlsafe(24))
    return arq.read_text()


class Motor(threading.Thread):
    def __init__(self):
        super().__init__(daemon=True)
        self.cmds, self.pear, self.cur = queue.Queue(), None, None
        self.st = {"ocupado": "Conectando...", "erro": "", "dj": False, "falando": False, "fala": "", "clima": "",
                   "voz": True, "volvoz": 60, "musica": {}, "bloco": [], "mixes": [], "retro": {}}
        self.st.update(modojogo=True, nivel=35, jogo="", gosto={})
        try:
            self.st.update({k: v for k, v in json.loads(AJUSTES.read_text()).items() if k in SALVOS})
        except (OSError, ValueError):
            pass
        self.pend, self.fora, self.atual, self.fala, self.arq = {}, 0, None, None, None
        self.vol, self.jogos, self.em_acao = None, jogos.Jogos(), False
        self.fm, self.retros, self.trava_retro = None, {}, threading.Lock()
        self.momento, self.radio, self.marco, self.resumido = None, None, {"n": 0, "texto": ""}, (0, {})
        self.nova = {"versao": atualizar.versao(), "nova": "", "notas": "", "estado": "", "erro": "", "feito": atualizar.recado()}
        self.partida, self.estante = partida.Partida(DADOS / "sorte.json"), None
        self.conquistas = conquistas.Conquistas(DADOS / "conquistas.json")
        self.gosto, self.mapa, self.pulo_meu = dj.Gosto(DADOS / "gosto.json"), {}, False
        self.st["gosto"] = self.gosto.resumo()

    # ----- ciclo -----
    def run(self):
        threading.Thread(target=self.vigiar_versao, daemon=True).start()
        while not self.conectar():
            time.sleep(5)
        self.vol = dj.Volume(self.pear, DADOS / "volume.json")
        threading.Thread(target=self.vigiar, daemon=True).start()
        threading.Thread(target=self.vigiar_jogo, daemon=True).start()
        while True:
            try:
                cmd, arg = self.cmds.get(timeout=1)
            except queue.Empty:
                cmd = None
            try:
                if cmd:
                    self.st["erro"] = ""
                    if cmd != "radio":
                        self.radio = None
                    getattr(self, "cmd_" + cmd)(arg)
                if self.st["dj"]:
                    self.passo()
            except Exception as e:  # o painel não pode morrer por uma falha de rede
                self.st["erro"] = str(e) if isinstance(e, RuntimeError) else f"Algo falhou ({type(e).__name__}). Tente de novo."
            self.st["ocupado"] = ""

    def conectar(self):
        try:
            try:
                self.pear = dj.Pear()
            except RuntimeError:
                if PAI or not APP.exists():
                    raise
                self.st["ocupado"] = "Abrindo o YT Music..."
                subprocess.Popen([str(APP)], cwd=pathlib.Path.home())
                time.sleep(15)
                self.pear = dj.Pear()
            self.st["ocupado"] = "Lendo seu gosto musical..."
            fm = self.fm = dj.LastFM()
            self.cur = dj.Curador(fm, gosto=self.gosto)
            try:
                h = retro.historico(fm)
                self.momento = self.cur.momento = momento.Momento(h)
                self.estante = estante.Estante(h, DADOS / "capas.json")
                self.premiar()
            except RuntimeError:  # sem o histórico o DJ funciona igual, só não sabe a hora
                pass
            self.st["mixes"] = [a for a, _ in fm.top_artistas("1month", 6)]
            self.st["retro"] = {n: {"artistas": fm.top_artistas(p, 5), "faixas": fm.top_faixas(p, 5)}
                                for n, p in (("mes", "1month"), ("ano", "12month"))}
            self.st.update(ocupado="", erro="")
            return True
        except Exception as e:
            self.st.update(ocupado="", erro=str(e) if isinstance(e, RuntimeError) else "Sem conexão. Tentando de novo...")
            return False

    def vigiar_versao(self):
        while True:
            self.procurar_versao()
            time.sleep(6 * 3600)

    def procurar_versao(self):
        if self.nova["estado"]:  # já está procurando ou baixando
            return
        self.nova.update(estado="procurando", erro="")
        try:
            self.nova.update(atualizar.procurar())
        except Exception:
            self.nova["erro"] = "Não consegui falar com o GitHub. Tente de novo mais tarde."
        self.nova["estado"] = ""

    def baixar_versao(self):
        if not self.nova["nova"] or self.nova["estado"] or not PAI:
            return
        self.nova.update(estado="baixando", erro="")
        try:
            atualizar.comecar(atualizar.baixar(self.nova["nova"]), PAI)
            self.nova["estado"] = "pronto"  # agora o app fecha, e quem espera por isso troca os arquivos
        except Exception as e:
            self.nova.update(estado="", erro=str(e) if isinstance(e, RuntimeError) else "Não consegui baixar a atualização. Nada foi mudado.")

    def vigiar_jogo(self):
        while True:
            try:
                acao, self.st["jogo"] = self.jogos.ler()
                self.em_acao = acao and self.st["modojogo"]
                fator = self.st["nivel"] / 100 if self.em_acao else 1.0
                if fator != self.vol.jogo:
                    self.vol.mudar(jogo=fator)
            except Exception as e:
                print("modo jogo:", type(e).__name__)
                time.sleep(2)
            time.sleep(0.3)

    def aprender(self, m, s={}):
        """Acompanha cada música e, quando ela troca, anota se você pulou, ouviu ou curtiu."""
        vid = m.get("videoId")
        if vid != s.get("id"):
            if s.get("id") and not self.pulo_meu:
                ev = dj.avaliar(s["ouvido"], s["dur"], s["antes"], s["depois"])
                self.gosto.anotar(s["faixa"], *ev)
                if "ouviu" in ev and self.momento:
                    self.momento.ouviu(*s["faixa"], datetime.datetime.now())
                    self.resumido = 0, {}
                if "ouviu" in ev and self.estante and all(s["faixa"]):
                    self.avisar(self.estante.ouviu(*s["faixa"], s["disco"]))
                    self.premiar()
                self.st["gosto"] = self.gosto.resumo()
            self.pulo_meu = False
            a = m.get("artist") or ""
            if dj.norm(a) not in self.cur.conhecidos:
                a = a.split(", ")[0].split(" e ")[0]
            s.update(id=vid, ouvido=0, antes=None, depois=None, dur=m.get("songDuration") or 0, disco=m.get("album") or "",
                     faixa=self.mapa.get(vid, (a, m.get("title") or "")))
        elif not m.get("isPaused"):
            s["ouvido"] += 1
            if s["ouvido"] == 20 and self.momento and all(s["faixa"]):
                self.avisar(self.momento.marco(*s["faixa"], datetime.date.today()))
            if s["ouvido"] == 2 or s["ouvido"] % 5 == 0:
                s["depois"] = (self.pear.req("GET", "/api/v1/like-state") or {}).get("state")
                s["antes"] = s["antes"] or s["depois"]

    def premiar(self):
        if self.estante:
            self.conquistas.conferir(self.estante, self.partida.contas)

    def avisar(self, texto):
        if texto:
            self.marco = {"n": self.marco["n"] + 1, "texto": texto}

    def pular(self):
        self.pulo_meu = True  # pulo do DJ não conta como desgosto seu
        self.pear.proxima()

    def vigiar(self):
        while True:
            try:
                m = self.pear.musica()
                self.st["musica"] = {k: m.get(k) for k in
                                     ("title", "artist", "imageSrc", "videoId", "isPaused", "songDuration", "elapsedSeconds")}
                if m.get("title") and not m.get("isPaused"):
                    self.partida.ouvindo(m.get("artist") or "", retro.limpar(m.get("artist") or "", m["title"]), m.get("videoId") or "")
                self.st["sorte"] = self.partida.ranking()
                self.aprender(m)
            except Exception:
                self.st["musica"] = {}
            time.sleep(1)

    # ----- DJ -----
    def enfileirar(self, faixas):
        achadas = {}
        for i, (a, t) in enumerate(faixas, 1):
            self.st["ocupado"] = f"Procurando as músicas ({i}/{len(faixas)})..."
            vid = self.pear.buscar(a, t)
            if vid:
                achadas.setdefault(vid, (a, t))
        if achadas:
            self.st["ocupado"] = "Montando a fila..."
            self.pear.tocar_a_seguir(list(achadas))
            self.mapa.update(achadas)
            self.st["bloco"] = [{"id": v, "a": a, "t": t} for v, (a, t) in achadas.items()]
        return achadas

    def bloco_radio(self, n):
        a, t = self.radio
        self.st["ocupado"] = "Procurando parecidas..."
        achadas = self.enfileirar(self.cur.radio(a, t, n))
        if achadas:  # sem fala: a rádio só emenda uma na outra
            self.pend, self.fala = dict(achadas), None
            self.st.update(clima="radio", fala=f"Na linha de {t}, de {a}.")
        return achadas

    def cmd_radio(self, _):
        m = self.st["musica"]
        if not m.get("title"):
            raise RuntimeError("Coloque uma música para tocar primeiro.")
        a = m.get("artist") or ""
        if dj.norm(a) not in self.cur.conhecidos:
            a = a.split(", ")[0].split(" e ")[0]
        self.radio = a, retro.limpar(a, m["title"])
        if not self.bloco_radio(10):
            self.radio = None
            raise RuntimeError("Não achei músicas parecidas com essa.")
        self.atual, self.fora = m.get("videoId"), 0
        self.st["dj"] = True

    def resumo(self):
        """O que a página do YT Music precisa saber: tela inicial, rádio e marcos."""
        quando, r = self.resumido
        if self.momento and time.time() - quando > 300:
            r = self.momento.resumo(datetime.datetime.now())
            self.resumido = time.time(), r
        return {**r, "pronto": bool(self.cur), "marco": self.marco, "partida": self.partida.fim, "conquistas": self.conquistas.nomes(), "atualizacao": self.nova, **{k: self.st[k] for k in ("dj", "clima", "ocupado", "erro")}}

    def novo_bloco(self, tipo=None):
        if self.radio and self.bloco_radio(6):
            return
        self.radio = None
        for _ in range(4):
            self.st["ocupado"] = "Escolhendo o próximo bloco..."
            clima, texto, fx = self.cur.bloco(dj.BLOCO, tipo)
            achadas = self.enfileirar(fx)
            if achadas:
                self.anunciar(clima, texto, achadas)
                return
            tipo = None
        raise RuntimeError("Não consegui montar um bloco agora.")

    def anunciar(self, clima, texto, achadas):
        a, t = next(iter(achadas.values()))
        self.pend, self.clima_novo = dict(achadas), clima
        self.fala = f"{texto} Começando com {t}, de {a}."
        self.arq = dj.sintetizar(self.fala) if self.st["voz"] else None

    def passo(self):
        m = self.st["musica"]
        vid = m.get("videoId")
        if not vid:
            return
        if vid != self.atual:
            self.atual = vid
            titulo = dj.norm(m.get("title") or "")
            meu = next((k for k, f in self.pend.items() if k == vid or titulo and dj.norm(f[1]) == titulo), None)
            self.fora = 0 if meu else self.fora + 1
            if meu:
                self.pend.pop(meu)
            if self.fora >= 2:  # você foi ouvir outra coisa: esquece o resto do bloco
                self.pend.clear()
                if self.radio:  # a rádio era só daquela música: não emenda o DJ por conta própria
                    self.cmd_parar(None)
                    self.radio = None
                    return
                self.fala = None
            if self.fala and meu:
                self.st.update(fala=self.fala, clima=self.clima_novo, ocupado="")
                if self.st["voz"] and not self.em_acao:  # não fala no meio do round
                    self.st["falando"] = True
                    try:
                        dj.falar_por_cima(self.vol, self.fala, self.arq, self.st["volvoz"])
                    finally:
                        self.st["falando"] = False
                self.fala = None
        falta = (m.get("songDuration") or 0) - (m.get("elapsedSeconds") or 0)
        if not self.pend and not self.fala and 0 < falta < 35:
            self.novo_bloco()

    # ----- comandos -----
    def cmd_clima(self, tipo):
        self.novo_bloco(tipo if tipo in dj.CLIMAS else None)
        self.st["dj"] = True
        self.pular()

    def cmd_parar(self, _):
        self.st.update(dj=False, fala="", clima="")
        self.pend, self.fala = {}, None

    def cmd_pedir(self, texto):
        texto = str(texto or "").strip()[:80]
        if not texto:
            return
        self.st["ocupado"] = f"Procurando {texto}..."
        achadas = self.enfileirar(self.cur.pedido(texto, 12))
        if not achadas:
            raise RuntimeError(f"Não achei nada para “{texto}”.")
        self.anunciar("pedido", f"Pedido anotado: {texto}.", achadas)
        self.st["dj"] = True
        self.pular()

    def cmd_descobertas(self, _):
        self.st["ocupado"] = "Preparando suas descobertas..."
        achadas = self.enfileirar(dj.descobertas(self.cur))
        if not achadas:
            raise RuntimeError("Não consegui montar as descobertas agora.")
        self.anunciar("descobertas", "Suas descobertas da semana chegaram.", achadas)
        self.st["dj"] = True
        self.pular()

    def retrospectiva(self, nome):
        if nome not in ("ano", "mes", "passado"):
            raise RuntimeError("Período inválido.")
        if not self.fm or not self.cur:
            raise RuntimeError(self.st["erro"] or "O DJ ainda está conectando. Tente de novo em alguns segundos.")
        with self.trava_retro:  # um pedido por vez; vale por 30 minutos
            quando, r = self.retros.get(nome, (0, None))
            if time.time() - quando > 1800:
                r = retro.montar(self.fm, self.pear, nome)
                self.retros[nome] = time.time(), r
            return r

    def cmd_retro(self, nome):
        r = self.retrospectiva(nome)
        achadas = self.enfileirar(r.get("tocar", []))
        if not achadas:
            raise RuntimeError("Não achei essas músicas agora.")
        self.anunciar("retro", f"Direto da sua retrospectiva de {r['titulo']}.", achadas)
        self.st["dj"] = True
        self.pular()

    def ver_estante(self):
        if not self.estante:
            raise RuntimeError(self.st["erro"] or "O DJ ainda está conectando. Tente de novo em alguns segundos.")
        r = {**self.estante.dados(), "conquistas": self.conquistas.dados()}
        if not r["buscando"] and any(not d["capa"] and d["id"] not in self.estante.semcapa for d in r["discos"]):
            threading.Thread(target=self.estante.buscar_capas, args=(self.pear,), daemon=True).start()
            r["buscando"] = True
        return r

    def cmd_disco(self, qual):
        d = next((d for d in self.estante.discos() if d["id"] == qual), None) if self.estante else None
        achadas = self.enfileirar([(d["artista"], t) for t, _ in d["faixas"][:12]]) if d else None
        if not achadas:
            raise RuntimeError("Não achei esse disco agora.")
        self.anunciar("disco", f"{d['nome']}, direto da sua estante.", achadas)
        self.st["dj"] = True
        self.pular()

    def imediato(self, cmd, arg):
        """Comandos leves, sem esperar o motor."""
        rotas = {"play": "toggle-play", "next": "next", "prev": "previous", "like": "like"}
        if cmd in rotas and self.pear:
            self.pear.req("POST", "/api/v1/" + rotas[cmd])
        elif cmd == "voz":
            self.st["voz"] = bool(arg)
        elif cmd == "volvoz":
            self.st["volvoz"] = max(0, min(100, int(arg)))
        elif cmd == "modojogo":
            self.st["modojogo"] = bool(arg)
        elif cmd == "nivel":
            self.st["nivel"] = max(5, min(100, int(arg)))
        elif cmd in ("procurar", "atualizar"):
            threading.Thread(target=self.procurar_versao if cmd == "procurar" else self.baixar_versao, daemon=True).start()
        elif cmd == "feito" and arg in conquistas.FEITOS:
            self.conquistas.fez(arg)
            self.premiar()
        elif cmd == "zerar":
            self.gosto.zerar()
            self.st["gosto"] = self.gosto.resumo()
        elif hasattr(self, "cmd_" + cmd):
            if self.cur and not self.st["ocupado"] and self.cmds.empty():
                self.st["ocupado"] = "Só um instante..."
                self.cmds.put((cmd, arg))
        else:
            return False
        if cmd in SALVOS:
            AJUSTES.write_text(json.dumps({k: self.st[k] for k in SALVOS}))
        return True


DADOS.mkdir(exist_ok=True)
motor = Motor()
janelas = 0
trava = threading.Lock()


class Web(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def permitido(self):
        q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
        dado = self.headers.get("X-Chave") or q.get("k", [""])[0]
        return self.headers.get("Host") == f"127.0.0.1:{PORTA}" and hmac.compare_digest(dado.encode(), CHAVE.encode())

    def responder(self, codigo, corpo=b"", tipo="text/plain"):
        self.send_response(codigo)
        self.send_header("Content-Type", tipo + "; charset=utf-8")
        self.send_header("Content-Length", str(len(corpo)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; "
                         "img-src https: data:; connect-src 'self'; frame-ancestors https://music.youtube.com")
        self.end_headers()
        self.wfile.write(corpo)

    def do_GET(self):
        global janelas
        if not self.permitido():
            return self.responder(403)
        rota = urllib.parse.urlparse(self.path).path
        if rota == "/":
            return self.responder(200, (PASTA / "painel.html").read_bytes(), "text/html")
        if rota == "/retro":
            return self.responder(200, (PASTA / "retro.html").read_bytes(), "text/html")
        if rota == "/estante":
            return self.responder(200, (PASTA / "estante.html").read_bytes(), "text/html")
        if rota == "/mvp":  # segura a resposta até sair um MVP
            visto = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query).get("n", ["0"])[0]
            return self.responder(200, json.dumps(motor.partida.esperar_mvp(int(visto) if visto.isdecimal() else 0)).encode(), "application/json")
        if rota == "/partida":
            return self.responder(200, json.dumps(motor.partida.cartao).encode(), "application/json")
        if rota == "/estante/dados":
            try:
                codigo, r = 200, motor.ver_estante()
            except RuntimeError as e:
                codigo, r = 503, {"erro": str(e)}
            return self.responder(codigo, json.dumps(r).encode(), "application/json")
        if rota == "/resumo":
            return self.responder(200, json.dumps(motor.resumo()).encode(), "application/json")
        if rota == "/retro/dados":
            q = urllib.parse.parse_qs(urllib.parse.urlparse(self.path).query)
            try:
                codigo, r = 200, motor.retrospectiva(q.get("p", [""])[0])
            except Exception as e:
                codigo, r = 503, {"erro": str(e) if isinstance(e, RuntimeError) else "O Last.fm não respondeu. Tente de novo daqui a pouco."}
            return self.responder(codigo, json.dumps(r).encode(), "application/json")
        if rota != "/estado":
            return self.responder(404)
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        with trava:
            janelas += 1
        try:
            while True:
                self.wfile.write(b"data: " + json.dumps(motor.st).encode() + b"\n\n")
                self.wfile.flush()
                time.sleep(0.7)
        except OSError:
            pass
        finally:
            with trava:
                janelas -= 1

    def receber_gsi(self):
        n = int(self.headers.get("Content-Length") or 0)
        if self.headers.get("Host") != f"127.0.0.1:{PORTA}" or not 0 < n < 200_000:
            return self.responder(403)
        try:
            d = json.loads(self.rfile.read(n))
            certo = hmac.compare_digest(str(d["auth"]["token"]).encode(), chave_gsi().encode())
        except (ValueError, KeyError, TypeError):
            certo = False
        if certo:
            motor.jogos.receber(d)
            antes = motor.partida.fim["n"], motor.partida.mvp
            motor.partida.receber(d)
            if antes != (motor.partida.fim["n"], motor.partida.mvp):
                motor.premiar()
        self.responder(200 if certo else 403)

    def do_POST(self):
        if self.path == "/gsi":
            return self.receber_gsi()
        if not self.permitido():
            return self.responder(403)
        try:
            n = int(self.headers.get("Content-Length") or 0)
            if n > 2000:
                return self.responder(413)
            c = json.loads(self.rfile.read(n))
            ok = motor.imediato(str(c.get("cmd")), c.get("arg"))
        except (ValueError, TypeError, AttributeError):
            ok = False
        except (urllib.error.URLError, TimeoutError):
            return self.responder(502)
        self.responder(204 if ok else 400)


class Servidor(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = False  # no Windows, reuse deixaria dois painéis na mesma porta


def abrir(url):
    edge = pathlib.Path(os.environ["ProgramFiles(x86)"]) / "Microsoft/Edge/Application/msedge.exe"
    subprocess.Popen([str(edge), f"--app={url}", f"--user-data-dir={DADOS / 'janela'}", "--window-size=1120,780",
                      "--no-first-run", "--no-default-browser-check"])


def main():
    if sys.stdout is None:  # pythonw não tem console
        sys.stdout = sys.stderr = open(DADOS / "painel.log", "w", encoding="utf-8", buffering=1)
    marca = DADOS / "painel.url"
    for _ in range(20 if PAI else 1):  # ao reiniciar o app, espera o motor antigo sair
        try:
            srv = Servidor(("127.0.0.1", PORTA), Web)
            break
        except OSError:
            if PAI:
                time.sleep(1)
    else:
        return None if PAI else abrir(marca.read_text())  # já está aberto: só mostra a janela
    url = f"http://127.0.0.1:{PORTA}/?k={CHAVE}"
    marca.write_text(url)
    motor.start()
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    if PAI:  # vive enquanto o YT Music viver
        k = ctypes.WinDLL("kernel32")
        k.OpenProcess.restype = ctypes.c_void_p
        h = k.OpenProcess(0x100000, False, PAI)  # SYNCHRONIZE
        if h:
            k.WaitForSingleObject(ctypes.c_void_p(h), 0xFFFFFFFF)
        return marca.unlink(missing_ok=True)
    if "--sem-janela" not in sys.argv:
        abrir(url)
    vazio, limite = 0, 60
    while vazio < limite:  # fechou a janela, encerra o DJ
        time.sleep(1)
        if janelas:
            vazio, limite = 0, 8
        elif not motor.st["falando"]:
            vazio += 1
    marca.unlink(missing_ok=True)


if __name__ == "__main__":
    main()
