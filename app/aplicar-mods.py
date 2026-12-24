"""Reaplica no Pear Desktop o fade de volume e o DJ embutido (use depois de uma atualização).
Feche o YT Music e rode: python aplicar-mods.py
Desfazer: copie resources/app.asar.bak por cima de resources/app.asar."""
import pathlib, re, shutil, sys
aqui = pathlib.Path(__file__).resolve().parent
asar = pathlib.Path.home() / "scoop/apps/pear-desktop/current/resources/app.asar"
FADE = br"""onPlayerApiReady(p){let b=1,s=-1;setInterval(()=>{let v=document.querySelector("video"),d=p.getDuration(),t=p.getCurrentTime();if(!v||v.paused||!(d>20))return;if(s<0||Math.abs(v.volume-s)>1e-6)b=v.volume;let c=this.config??{},g=Math.min(1,t*1e3/(c.fadeInDuration||1),(d-t)*1e3/(c.fadeOutDuration||1));g=Math.sin(Math.max(0,g)*Math.PI/2);if(g<1)v.volume=b*g,s=v.volume;else if(s>=0)v.volume=b,s=-1},50)}"""
DJ = ('async backend(c) { try { await (await import("%s")).default(c) } catch (x) { console.error(x) } }'
      % (aqui / "pear-dj.mjs").as_uri()).encode()
# ponytail: trocas do mesmo tamanho; se o código do app mudar, aborta sem gravar
# se a pasta mudou de lugar, troca o endereço antigo pelo novo
NOSSO = re.compile(rb'async backend\(c\) \{ try \{ await \(await import\("[^"]*"\)\)\.default\(c\) \} catch \(x\) \{ console\.error\(x\) \} \} *')
MODS = [
    ("fade", FADE, re.compile(rb"onPlayerApiReady\(\)\{let e,t=!0,n,r=async e=>this\.ipc\?\.invoke\(`audio-url`.{0,4000}?o\(async e=>\{await n;let t=await r\(e\);t&&s\(t\)\}\)\}", re.S)),
    ("dj", DJ, re.compile(rb'async backend\(\{ ipc: t \}\) \{\s*let n = await e\.create\(\{ fetch: r\(\) \}\);\s*t\.handle\("audio-url".{0,200}?\n\t\}', re.S)),
]
b = original = asar.read_bytes()
for nome, novo, alvo in MODS:
    if novo in b:
        print(nome, "já aplicado")
        continue
    achados = list(alvo.finditer(b)) or (list(NOSSO.finditer(b)) if nome == "dj" else [])
    if len(achados) != 1 or len(novo) > len(achados[0][0]):
        sys.exit(f"ERRO em {nome}: o código do app mudou, nada alterado")
    i, j = achados[0].span()
    b = b[:i] + novo.ljust(j - i) + b[j:]
    print(nome, "aplicado")
assert len(b) == len(original)
if b != original:
    if FADE not in original:  # nunca troca o backup limpo por um já modificado
        shutil.copy2(asar, asar.with_name("app.asar.bak"))
    asar.write_bytes(b)
