# MyMusicPlayer — Órbita Musical

Visualizador musical local, com as seis formas do Órbita e até 500 mil partículas. Os graves, médios, agudos e transientes do áudio controlam a animação em tempo real.

## Usar no Windows

1. Baixe o repositório em **Code → Download ZIP** e extraia.
2. Coloque seus MP3 em `musics/`. Subpastas e extensões `.MP3` também funcionam.
3. Com Python 3 instalado, abra `Iniciar.bat` (duplo clique). Não é preciso instalar bibliotecas nem digitar comandos.
4. O navegador será aberto. Clique em **Reproduzir biblioteca** para iniciar (a política de áudio dos navegadores exige um clique).
5. Mantenha a janela do servidor aberta. Feche-a quando terminar.

Se não tiver Python, instale pelo [site oficial](https://www.python.org/downloads/windows/), marcando a opção de adicionar ao PATH. No Linux/macOS, execute `python3 server.py`. Também é possível abrir `index.html` diretamente e escolher arquivos manualmente, sem servidor.

## Recursos

- Biblioteca detectada automaticamente ao abrir; botão para atualizar após adicionar músicas.
- Ordem alfabética por caminho, reprodução contínua e seleção de faixa.
- Controle de volume, pausa, busca no áudio, anterior/próxima, intensidade e qualidade visual.
- Teclas: Espaço (tocar/pausar), F (tela cheia), H (mostrar/ocultar controles).
- WebGL 2 recomendado. Sem aceleração gráfica, o áudio e os controles continuam funcionando.
- Servidor HTTP apenas no computador local (`127.0.0.1`), com suporte a pedidos de intervalos de bytes para avançar/retroceder na faixa.
- Sem CDN, API externa ou upload de músicas. `musics/` fica ignorada pelo Git para evitar publicação acidental de músicas pessoais em um repositório público.

## Testes

`python -m unittest discover -s tests -v`

Os testes verificam a listagem recursiva, nomes Unicode, intervalos de bytes e bloqueio de acesso fora da pasta. O player deve ser aberto em Chrome, Edge ou outro navegador com Web Audio e WebGL 2.
