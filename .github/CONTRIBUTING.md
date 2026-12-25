# Mexendo no código

Não tem etapa de compilação: o app lê os arquivos direto da pasta. Mudou um `.mjs` ou `.py`, feche e abra o YT Music. Nas páginas `.html`, basta sair e entrar na tela de novo.

Para trabalhar com Git, clone o repositório e rode `instalar.ps1` nessa pasta. O botão de atualizar não mexe em pastas com Git: use `git pull`.

## Arquivos

Tudo dentro de `app`, menos o `instalar.ps1`.

| Arquivo | Para quê |
| --- | --- |
| `pear-dj.mjs` | Entra no app: menu, vinil, letra, barra, transição e som |
| `disco.mjs` | Modo álbum, com lado A e lado B |
| `aparencia.mjs` | Ajustes e janelinha Aparência |
| `inicio.mjs` | Tela inicial |
| `cinema.mjs` | Tema Cinema |
| `suave.mjs` | Movimento de abrir, fechar e trocar. Tela nova deve usar as regras daqui |
| `barra.mjs` | Acha cada peça da barra de baixo, na versão antiga e na nova do YouTube |
| `trecho.mjs` | Repetir um trecho da música |
| `cartao.mjs` | Cartão da letra e cartão da partida |
| `kit.mjs` | Kit de MVP |
| `mini.mjs`, `mini-preload.cjs`, `mini.html` | Mini player |
| `novidade.mjs`, `atualizar.py` | Aviso de versão nova e atualização |
| `dj.py`, `painel.py`, `painel.html` | Motor e painel do DJ |
| `partida.py`, `jogos.py` | O que acontece no jogo |
| `estante.py`, `estante.html` | Estante |
| `conquistas.py` | Conquistas, adesivos e cores de disco |
| `momento.py` | Som do horário e marcos |
| `retro.py`, `retro.html` | Retrospectiva |
| `spotify.css` | Cores do app |
| `instalar.ps1`, `configurar.py`, `aplicar-mods.py` | Instalação |

## Testes

Cada parte testa a si mesma, sem tocar nos seus dados:

```powershell
$py = ".venv\Scripts\python.exe"
foreach ($t in "dj", "retro", "momento", "partida", "estante", "conquistas", "jogos", "teste_painel") { & $py -X utf8 "app\$t.py" }
& $py -X utf8 app\configurar.py --teste
& $py -X utf8 app\atualizar.py --teste
```

## Publicar uma versão

1. Mude o número em `app/versao.txt` e escreva o que mudou em `docs/NOVIDADES.md`.
2. Faça o commit e envie.
3. Publique com a etiqueta igual ao número: `gh release create v1.1 --title "1.1" --notes "- o que mudou"`.

Os itens que começam com `-` aparecem para as pessoas dentro do app. A pasta `docs` não vai no pacote (veja `.gitattributes`).

## Cuidados

- O motor só aceita pedidos do próprio PC, com uma chave que muda a cada vez que o app abre. Rota nova passa por `permitido()`.
- A página pede coisas ao motor por uma lista fechada de comandos, em `atender()`.
- O Pear Desktop fica na versão 3.12.1. Se o código dele mudar, `aplicar-mods.py` para sem alterar nada.
