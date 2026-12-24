"""Teste do motor com um player de mentira: marcos, rádio e leitura ao mesmo tempo que escrita."""
import datetime as dt, threading, time
import conquistas, estante, momento, painel, partida
painel.motor.gosto.arq=None
painel.motor.partida=partida.Partida();painel.motor.conquistas=conquistas.Conquistas()  # não mexe nos seus dados
M=painel.motor
class Pear:
    log=[]
    def req(s,m,r,c=None,espera=15): return {"state":"INDIFFERENT"}
    def proxima(s): s.log.append("pulou")
    def buscar(s,a,t): return f"{a}|{t}"
    def tocar_a_seguir(s,ids): s.log.append(ids)
M.pear=Pear();M.st["voz"]=False
h=[[int(dt.datetime(2026,12,1,9,i).timestamp()),"The Clash",f"m{i}",""] for i in range(24)]
M.momento=momento.Momento(h)
class Cur:
    conhecidos={"the clash"};n=0
    def radio(s,a,t,n): s.n+=1;return [("Art%d"%s.n,f"r{s.n}-{i}") for i in range(n)]
    def bloco(s,n,t=None): return "mes","Oi.",[("X",f"b{i}") for i in range(n)]
M.cur=Cur()
m={"videoId":"v","title":"nova","artist":"The Clash","songDuration":200,"elapsedSeconds":1,"isPaused":False}
for _ in range(22): M.aprender(m)
assert M.marco=={"n":1,"texto":"25ª vez ouvindo The Clash"},M.marco
# rádio renova sozinha
M.st["musica"]=m;M.cmd_radio(None);assert M.st["clima"]=="radio" and len(M.pend)==10 and "pulou" not in Pear.log
for k in list(M.pend):
    M.st["musica"]={"videoId":k,"title":k.split("|")[1],"songDuration":200,"elapsedSeconds":5};M.passo()
assert not M.pend;M.passo();assert M.cur.n==1
M.st["musica"]["elapsedSeconds"]=180;M.passo();assert M.cur.n==2 and len(M.pend)==6 and M.st["clima"]=="radio"
# foi ouvir outra coisa: rádio acaba
for v in "ab": M.st["musica"]={"videoId":v,"title":v,"songDuration":200,"elapsedSeconds":5};M.passo()
assert not M.pend and M.radio is None and not M.st["dj"]
# leitura e escrita ao mesmo tempo
erros=[];fim=time.time()+4
def esc():
    i=0
    while time.time()<fim: i+=1;M.momento.ouviu(f"A{i}","x",dt.datetime.now())if i<3000 else time.sleep(.01)
def ler():
    while time.time()<fim:
        try: M.momento.resumo(dt.datetime.now());M.momento.fatores(dt.datetime.now())
        except Exception as e: erros.append(repr(e))
t=[threading.Thread(target=f) for f in (esc,ler,ler)];[x.start() for x in t];[x.join() for x in t];assert not erros, erros[0]
# disco sobe de nível quando a música acaba
M.estante=estante.Estante([[1,"The Clash","nova","Sandinista"]]*5);M.pulo_meu=False;z={}
a={"videoId":"z1","title":"nova","artist":"The Clash","album":"Sandinista","songDuration":30,"isPaused":False}
for _ in range(31): M.aprender(a,z)
M.aprender({**a,"videoId":"z2","title":"outra"},z)
assert M.marco["texto"]=="Sandinista ganhou vinil colorido na sua estante",M.marco
M.pear.buscar=lambda a,t:"abc";d=M.ver_estante();assert d["discos"][0]["vezes"]==6
M.cmd_disco(d["discos"][0]["id"]);assert M.st["dj"] and M.fala.startswith("Sandinista, direto")
# conquistas: a página avisa, o motor conta
for _ in range(5): assert M.imediato("feito","virada")
assert M.resumo()["conquistas"]==["Mão de DJ"] and not M.imediato("feito","ouro")
assert len(M.ver_estante()["conquistas"])==len(conquistas.LISTA)
assert M.resumo()["partida"]=={"n":0,"texto":""}
print("painel ok")
