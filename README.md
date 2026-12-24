# YT Music com DJ

Deixa o YouTube Music do PC com cara e recursos de Spotify. É uma camada por cima do [Pear Desktop](https://github.com/pear-devs/pear-desktop) 3.12.1, só para Windows.

## O que tem

- **DJ:** escolhe blocos de música pelo seu gosto (Last.fm), apresenta com voz e aprende com o que você pula ou curte.
- **Passagem entre músicas:** o fim de uma toca por cima do começo da outra, também ao pular.
- **Vinil:** toca-discos no lugar da capa, com troca de disco animada, tela cheia e letra sincronizada.
- **Pegue o disco:** gire o vinil com o mouse para voltar ou avançar, com som de scratch. Clique no braço para levantar a agulha, ou arraste para escolher o ponto.
- **Chiado de vinil:** estalinhos bem baixos e o som da agulha. Dá para desligar na Aparência.
- **Estante:** os discos que você mais ouve, que viram coloridos, prata, ouro e edição rara.
- **Kit de MVP (CS2):** 10 segundos de uma música sua tocam quando você é MVP, e depois a música volta de onde parou.
- **Música da sorte (CS2):** quantos rounds você ganhou com cada música tocando.
- **Tela inicial:** uma loja de discos, com capas para folhear e prateleiras que se mexem na rolagem. Dá para desligar na Aparência.
- **Rádio da música:** botão na barra que monta uma fila na linha da música atual, misturando conhecidas e novidades.
- **Som do horário:** o DJ aprende o que você ouve em cada parte do dia.
- **Marcos:** avisos como "100ª vez ouvindo...".
- **Cartão da letra:** escolha um trecho e salve como imagem.
- **Retrospectiva:** seu ano ou mês em música, em formato de história, com imagem para compartilhar. Conta a partir do dia em que seu Last.fm começou.
- **Aparência:** seis temas prontos e janelinha para escolher cor, barra da música, estilo do vinil, transição e som.
- **Mini player:** janela pequena por cima dos outros programas.
- **Som:** mesmo volume em todas as músicas e ajustes de graves, voz e brilho.
- **Modo jogo:** abaixa a música durante a ação no CS2, LoL, Valorant e Deadlock.

## Instalar

1. Instale o [Scoop](https://scoop.sh), se ainda não tiver.
2. Clique em **Code > Download ZIP** aqui no GitHub e extraia numa pasta que não vá mudar de lugar. Abra o PowerShell nessa pasta.
3. Rode:

   ```powershell
   powershell -ExecutionPolicy Bypass -File instalar.ps1
   ```

4. Entre na sua conta, permita o DJ e conecte seu Last.fm em **Plugins > Scrobbler**.

## Atualizar ou consertar

- **Depois de `git pull`:** feche e abra o YT Music. Se mudou `configurar.py` ou `aplicar-mods.py`, feche o app e rode `instalar.ps1` de novo.
- **O DJ ou a transição sumiram:** o app foi atualizado ou reinstalado. Feche-o e rode `instalar.ps1`.
- **Desfazer:** `scoop uninstall pear-desktop` e instale de novo. Para voltar os ajustes, há cópias `config.json.bak-*` em `%APPDATA%\YouTube Music`.

## Privacidade

Nada da sua conta fica nesta pasta: login, gosto aprendido, senhas, estante e kit de MVP ficam em `%APPDATA%`. Saem do PC o nome da música e do artista (para o LRCLIB, que busca a letra), as consultas ao Last.fm e o texto das falas (para a voz da Microsoft).

## Arquivos

| Arquivo | Para quê |
| --- | --- |
| `pear-dj.mjs` | Entra no app: menu, vinil, letra, barra, transição e som |
| `aparencia.mjs` | Ajustes e janelinha Aparência |
| `mini.mjs`, `mini-preload.cjs`, `mini.html` | Mini player |
| `dj.py`, `painel.py`, `painel.html` | Motor e painel do DJ |
| `inicio.mjs` | Tela inicial |
| `cartao.mjs` | Cartão da letra |
| `kit.mjs`, `partida.py` | Kit de MVP e música da sorte |
| `estante.py`, `estante.html` | Estante |
| `momento.py` | Som do horário e marcos |
| `retro.py`, `retro.html` | Retrospectiva |
| `jogos.py` | Percebe quando você está jogando |
| `spotify.css` | Tema |
| `configurar.py`, `aplicar-mods.py`, `instalar.ps1` | Instalação |

Testes: `python dj.py`, `python retro.py`, `python momento.py`, `python partida.py`, `python estante.py`, `python teste_painel.py`, `python jogos.py` e `python configurar.py --teste`.
