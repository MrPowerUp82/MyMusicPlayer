# Órbita — MyMusicPlayer

Player musical PWA para GitHub Pages. Interface inspirada em players modernos, com biblioteca, busca, favoritas, aleatório, repetição e visualizador reativo original de até 500 mil partículas.

**Site:** https://mrpowerup82.github.io/MyMusicPlayer/

## Publicar

Em Settings → Pages, escolha **GitHub Actions** como Source se ainda não estiver configurado. A workflow publica automaticamente a branch main. Não é necessário Python, servidor ou instalação de dependências para usar o aplicativo.

## Músicas

- **Privadas:** use Adicionar MP3 ou Importar pasta. As cópias são armazenadas em IndexedDB no navegador e não são enviadas ao GitHub. Permita armazenamento persistente quando o navegador oferecer. O conteúdo pode ser removido ao limpar dados do site.
- **Catálogo público:** coloque apenas MP3 cuja publicação você está autorizado a fazer em `musics/` (inclusive subpastas). O deploy gera `tracks.json`. O Git ignora MP3 por padrão para evitar publicação acidental; adicione intencionalmente apenas as faixas autorizadas.
- **Offline:** importe faixas locais ou clique em Salvar faixas offline para copiar as faixas do catálogo. O service worker armazena a interface; abra o site ao menos uma vez conectado. Instale pelo botão do navegador ou pelo menu Instalar aplicativo. No iOS, use Compartilhar → Adicionar à Tela de Início.

O visualizador usa Web Audio e WebGL 2. Se a GPU não for compatível, a reprodução continua disponível. Espaço: tocar/pausar; F: tela cheia; H: modo imersivo.

## Desenvolvimento

`python build.py` apenas para gerar a pasta `dist/` em desenvolvimento/CI. A hospedagem é estática. Para testar localmente, sirva `dist/` em localhost ou HTTPS.

