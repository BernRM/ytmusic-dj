"""Procura versão nova no GitHub e troca os arquivos com o app fechado.
python atualizar.py --teste    confere a lógica numa pasta temporária, sem tocar em nada seu"""
import ctypes, io, json, os, pathlib, re, shutil, subprocess, sys, tempfile, time, urllib.error, urllib.request, zipfile

REPO = "BernRM/ytmusic-dj"
AQUI = pathlib.Path(__file__).resolve().parent.parent  # a pasta do projeto; o código fica em app
DADOS = pathlib.Path(os.environ["APPDATA"]) / "YTMusic DJ"
APP = pathlib.Path.home() / "scoop/apps/pear-desktop/current/YouTube Music.exe"
PRECISA = tuple("app/" + f for f in ("pear-dj.mjs", "painel.py", "dj.py", "atualizar.py", "configurar.py", "aplicar-mods.py", "requirements.txt", "versao.txt"))
SEM_JANELA = 0x08000000


def numero(v):
    """"v1.10" vira (1, 10); qualquer coisa fora desse formato é recusada."""
    m = re.fullmatch(r"v?(\d{1,4})\.(\d{1,4})(?:\.(\d{1,4}))?", v.strip())
    if not m:
        raise RuntimeError("Número de versão inválido.")
    return tuple(int(x or 0) for x in m.groups())


def versao(pasta=AQUI):
    return (pasta / "app/versao.txt").read_text().strip()


def pegar(url, limite=20_000_000):
    q = urllib.request.Request(url, headers={"User-Agent": "ytmusic-dj"})
    with urllib.request.urlopen(q, timeout=20) as r:
        b = r.read(limite + 1)
    if len(b) > limite:
        raise RuntimeError("O arquivo da atualização veio grande demais.")
    return b


def procurar(baixa=pegar, pasta=AQUI):
    """A versão publicada, se for mais nova que esta; senão, vazio."""
    try:
        r = json.loads(baixa(f"https://api.github.com/repos/{REPO}/releases/latest"))
    except urllib.error.HTTPError as e:
        if e.code == 404:  # nenhuma versão publicada ainda
            return {"nova": "", "notas": ""}
        raise
    if numero(r["tag_name"]) <= numero(versao(pasta)):
        return {"nova": "", "notas": ""}
    return {"nova": r["tag_name"].lstrip("v"), "notas": str(r.get("body") or "")[:4000]}


def baixar(nova, baixa=pegar, pasta=AQUI, dados=DADOS):
    """Baixa e confere tudo com o app ainda aberto. Devolve a pasta com os arquivos novos."""
    if (pasta / ".git").exists():
        raise RuntimeError("Esta pasta usa Git. Feche o app e rode git pull nela.")
    numero(nova)
    destino = dados / "atualizacao"
    shutil.rmtree(destino, ignore_errors=True)
    with zipfile.ZipFile(io.BytesIO(baixa(f"https://github.com/{REPO}/archive/refs/tags/v{nova}.zip"))) as z:
        if sum(i.file_size for i in z.infolist()) > 60_000_000:
            raise RuntimeError("O arquivo da atualização veio grande demais.")
        z.extractall(destino)
    raiz = next(p for p in destino.iterdir() if p.is_dir())
    if any(not (raiz / f).is_file() for f in PRECISA) or versao(raiz) != nova:
        raise RuntimeError("A atualização veio incompleta. Tente de novo mais tarde.")
    for p in raiz.glob("app/*.py"):
        compile(p.read_text(encoding="utf-8-sig"), p.name, "exec")
    return raiz


def rodar(pasta, *args):
    py = pasta / ".venv/Scripts/python.exe"
    subprocess.run([str(py), "-X", "utf8", *args], cwd=pasta, check=True, creationflags=SEM_JANELA, timeout=300)


def trocar(raiz, pasta=AQUI, dados=DADOS, rodar=rodar):
    """Copia só o que mudou. Se algo falhar, devolve os arquivos de antes."""
    novos = [p.relative_to(raiz) for p in raiz.rglob("*") if p.is_file()]
    mudou = [f for f in novos if not (pasta / f).exists() or (pasta / f).read_bytes() != (raiz / f).read_bytes()]
    copia = dados / "versao-anterior"
    shutil.rmtree(copia, ignore_errors=True)
    antigos = [f for f in mudou if (pasta / f).exists()]
    for f in antigos:
        (copia / f).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(pasta / f, copia / f)
    try:
        for f in mudou:
            (pasta / f).parent.mkdir(parents=True, exist_ok=True)
            shutil.copy2(raiz / f, pasta / f)
        nomes = {f.as_posix() for f in mudou}
        if "app/requirements.txt" in nomes:
            rodar(pasta, "-m", "pip", "install", "--quiet", "--disable-pip-version-check", "-r", "app/requirements.txt")
        for f in ("app/configurar.py", "app/aplicar-mods.py"):
            if f in nomes:
                rodar(pasta, f)
    except Exception:
        for f in mudou:
            if f in antigos:
                shutil.copy2(copia / f, pasta / f)
            else:
                (pasta / f).unlink(missing_ok=True)
        raise
    return mudou


def esperar(pid, segundos=60):
    k = ctypes.WinDLL("kernel32")
    k.OpenProcess.restype = ctypes.c_void_p
    h = k.OpenProcess(0x100000, False, pid)  # SYNCHRONIZE
    return not h or k.WaitForSingleObject(ctypes.c_void_p(h), segundos * 1000) == 0


def comecar(raiz, pid):
    """Deixa o instalador esperando o app fechar."""
    subprocess.Popen([sys.executable, "-X", "utf8", str(AQUI / "app/atualizar.py"), "--instalar", str(raiz), str(pid)], cwd=AQUI,
                     stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=SEM_JANELA | 0x200)


def instalar(raiz, pid, pasta=AQUI, dados=DADOS, app=(str(APP),), rodar=rodar):
    if not esperar(pid):  # o app não fechou: não mexe em nada
        return
    time.sleep(2)  # o motor sai logo depois do app
    try:
        trocar(raiz, pasta, dados, rodar)
        texto = f"Atualizado para a versão {versao(pasta)}"
    except Exception as e:
        texto = "A atualização falhou, então voltei para a versão de antes"
        (dados / "atualizar.log").write_text(repr(e), encoding="utf-8")
    (dados / "atualizado.txt").write_text(texto, encoding="utf-8")
    shutil.rmtree(dados / "atualizacao", ignore_errors=True)
    subprocess.Popen(app, cwd=pathlib.Path.home())


def recado(dados=DADOS):
    """O que contar depois de uma atualização. Só aparece uma vez."""
    arq = dados / "atualizado.txt"
    try:
        texto = arq.read_text(encoding="utf-8")
        arq.unlink()
        return texto
    except OSError:
        return ""


def teste():
    assert numero("v1.10") > numero("1.9") and numero("1.2") == numero("1.2.0")
    for ruim in ("../1.0", "1", "v1.0/x", "", "1.0;x"):
        try:
            numero(ruim)
        except RuntimeError:
            continue
        raise AssertionError(ruim)
    with tempfile.TemporaryDirectory() as d:
        d = pathlib.Path(d)
        pasta, dados = d / "app", d / "dados"
        (pasta / "app").mkdir(parents=True); dados.mkdir()
        for f in PRECISA:
            (pasta / f).write_text("1.0" if f == "app/versao.txt" else "x = 1")
        (pasta / "meu.txt").write_text("não mexe")
        def pacote(v, **extra):
            b = io.BytesIO()
            with zipfile.ZipFile(b, "w") as z:
                for f, t in {**dict.fromkeys(PRECISA, "x = 1"), "app/versao.txt": v, **{"app/" + k.replace("__", "."): t for k, t in extra.items()}}.items():
                    z.writestr(f"ytmusic-dj-{v}/{f}", t)
            return b.getvalue()
        api = lambda v: lambda url: json.dumps({"tag_name": v, "body": "- oi"}).encode()
        assert procurar(api("v1.0"), pasta)["nova"] == "" and procurar(api("v0.9"), pasta)["nova"] == ""
        assert procurar(api("v1.1"), pasta) == {"nova": "1.1", "notas": "- oi"}
        raiz = baixar("1.1", lambda url: pacote("1.1", novo__py="y = 2", dj__py="x = 2"), pasta, dados)
        for ruim in (pacote("1.2"), pacote("1.1", ruim__py="def")):  # versão trocada; código quebrado
            try:
                baixar("1.1", lambda url: ruim, pasta, d / "outro")
            except (RuntimeError, SyntaxError):
                continue
            raise AssertionError("aceitou pacote ruim")
        feito = []
        mudou = trocar(raiz, pasta, dados, lambda *a: feito.append(a))
        assert {f.as_posix() for f in mudou} == {"app/versao.txt", "app/novo.py", "app/dj.py"} and not feito
        assert versao(pasta) == "1.1" and (pasta / "meu.txt").exists()
        # falha no meio: volta tudo, e o app abre mesmo assim
        raiz = baixar("1.2", lambda url: pacote("1.2", configurar__py="x = 3", extra__py="z = 1"), pasta, dados)
        def quebra(*a): raise OSError("teste")
        p = subprocess.Popen([sys.executable, "-c", "import time; time.sleep(1)"])
        instalar(raiz, p.pid, pasta, dados, (sys.executable, "-c", f"open({str(d / 'abriu')!r}, 'w')"), quebra)
        assert p.poll() is not None and versao(pasta) == "1.1" and (pasta / "app/configurar.py").read_text() == "x = 1" and not (pasta / "app/extra.py").exists()
        assert "falhou" in recado(dados) and recado(dados) == ""
        for _ in range(50):
            if (d / "abriu").exists():
                break
            time.sleep(.1)
        assert (d / "abriu").exists()
        (pasta / ".git").mkdir()
        try:
            baixar("1.3", lambda url: b"", pasta, dados)
            raise AssertionError("mexeu numa pasta com Git")
        except RuntimeError:
            pass
        time.sleep(.3)
    print("atualizar ok")


if __name__ == "__main__":
    if sys.argv[1:2] == ["--instalar"]:
        instalar(pathlib.Path(sys.argv[2]), int(sys.argv[3]))
    elif "--teste" in sys.argv:
        teste()
