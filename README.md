# Órbita — MyMusicPlayer

Player musical PWA para GitHub Pages. Interface inspirada em players modernos, com biblioteca, busca, favoritas, aleatório, repetição e visualizador reativo original de até 500 mil partículas.

**Site:** https://mrpowerup82.github.io/MyMusicPlayer/

## Publicar

Em Settings → Pages, escolha **GitHub Actions** como Source se ainda não estiver configurado. A workflow publica automaticamente a branch main. Não é necessário Python, servidor ou instalação de dependências para usar o aplicativo.

## Músicas

- **Privadas:** use **Adicionar áudio** ou **Importar pasta** para arquivos MP3 e Opus. As cópias são armazenadas em IndexedDB no navegador e não são enviadas ao GitHub. Permita armazenamento persistente quando o navegador oferecer. O conteúdo pode ser removido ao limpar dados do site.
- **Catálogo público:** coloque apenas arquivos `.mp3` e `.opus` cuja publicação você está autorizado a fazer em `musics/` (inclusive subpastas). O deploy gera `tracks.json`. O build inclui os dois formatos encontrados nessa pasta. Mantenha os MP3 originais fora da pasta `musics/` usada no deploy quando quiser publicar somente as cópias Opus. Se usar Git no computador, faça commit e push dos arquivos para `main`; se usar a interface do GitHub, confirme o upload em **Commit changes**. Após o deploy, clique em Atualizar no player. A presença da faixa no repositório público significa que ela poderá ser baixada por qualquer pessoa.
- **Offline:** importe faixas locais ou clique em Salvar faixas offline para copiar as faixas do catálogo. O service worker armazena a interface; abra o site ao menos uma vez conectado. Instale pelo botão do navegador ou pelo menu Instalar aplicativo. No iOS, use Compartilhar → Adicionar à Tela de Início.

O visualizador usa Web Audio e WebGL 2. Se a GPU não for compatível, a reprodução continua disponível. Espaço: tocar/pausar; F: tela cheia; H: modo imersivo.

## Navegação por pastas

Abra **Pastas** no menu para ver as pastas e subpastas que contêm músicas, com suas quantidades de faixas. Selecione uma pasta para buscar ou reproduzir apenas as músicas dela (incluindo aleatório e repetição da fila). O catálogo público aparece em `musics/` e as importações locais em **Dispositivo**. A pasta selecionada é lembrada ao reabrir o player.

## Controles multimídia

As teclas multimídia do teclado e os controles do sistema (inclusive com o player em segundo plano, quando o navegador suporta Media Session) permitem reproduzir/pausar, parar, avançar e voltar faixas. O painel de mídia também mostra o título e artista e pode oferecer controle de posição. As teclas de volume do sistema continuam sob controle do sistema operacional. Se houver outros aplicativos reproduzindo áudio, o sistema escolhe qual sessão recebe as teclas.

## Preferências

Volume (desktop e celular), modo aleatório, repetição, coleção selecionada, favoritas, intensidade e quantidade de partículas são salvos automaticamente no navegador e restaurados ao reabrir o player, inclusive offline. A última música, a posição de reprodução, a fila e o histórico de faixas anteriores também são salvos. Ao reabrir o player, a faixa é carregada em pausa e pode ser retomada pelo botão «Continuar música», inclusive offline se estiver salva no dispositivo. Não é necessário criar conta ou clicar em Salvar. As preferências são locais ao dispositivo, perfil e endereço do site; limpar os dados do site pode apagá-las.

## Desenvolvimento

`python build.py` apenas para gerar a pasta `dist/` em desenvolvimento/CI. A hospedagem é estática. Para testar localmente, sirva `dist/` em localhost ou HTTPS.


