# Notas técnicas

Decisões de implementação, armadilhas já encontradas e o porquê de cada
escolha. O [README](../README.md) cobre o uso; este documento é para quem vai
mexer no código.

## Arquitetura

Três peças, cada uma fazendo o que faz melhor:

```
┌─────────────────────────────────────────────────────────┐
│  UI (React + Vite)          src/                        │
│  Palco fixo de 1920x1080 escalado por zoom              │
└───────────────▲─────────────────────────────────────────┘
                │ evento "evo://frame" (a cada pollMs)
┌───────────────┴─────────────────────────────────────────┐
│  Núcleo (Rust + Tauri)      src-tauri/                  │
│  sysinfo: CPU, memória, volumes, rede, processos        │
│  SMTC: faixa, capa, posição, transporte                 │
│  janela, monitor, persistência, autostart               │
└───────────────▲─────────────────────────────────────────┘
                │ um JSON por linha no stdout
┌───────────────┴─────────────────────────────────────────┐
│  Ponte de sensores (.NET 8)  bridge/                     │
│  LibreHardwareMonitor: temperatura, fan, potência, clock │
└─────────────────────────────────────────────────────────┘
```

A separação existe porque o `LibreHardwareMonitorLib` é .NET e é a fonte
mais completa de sensores no Windows. O núcleo em Rust sobe a ponte como
processo filho, lê o stdout e reinicia com espera crescente se ela cair.

## Rodando

Pré-requisitos: Node 18+, Rust (MSVC), .NET 8 SDK, WebView2.

```bash
npm install
```

Compilar a ponte de sensores (necessário uma vez, e a cada mudança em `bridge/`):

```bash
npm run bridge:build
```

Desenvolvimento, com a janela real do app:

```bash
npm run start
```

Instalador para distribuição:

```bash
npm run dist
```

Abrir só a interface no navegador, sem Tauri, para mexer no visual:

```bash
npm run dev
```

Nesse modo não há acesso a sensores, então entra um gerador de demonstração
(`src/lib/api.ts`) usado **apenas** fora do Tauri. O app empacotado nunca o
executa.

## Custo em repouso (medido)

Ryzen 5 5600, amostragem em 500 ms, Home no layout Simples, 20 s de média:

| Métrica | Valor |
|---|---|
| CPU (máquina inteira) | 0,8 % |
| Memória privada, total | 361 MB |
| ... `evo.exe` (Rust) | 16 MB |
| ... sidecar .NET | 35 MB |
| ... WebView2 (6 processos) | 310 MB |
| Executável | 3,4 MB |
| Instalador | 2,3 MB |

O que o Tauri economiza de verdade aqui é **disco**: não empacota um Chromium,
então o instalador fica em 2,3 MB em vez de ~200 MB. A memória continua
dominada pelo WebView2, que é Chromium do mesmo jeito, então não espere uma
economia grande de RAM em relação ao Electron. Subir o intervalo para 1 s nas
configurações derruba ainda mais a CPU.

## Diagnóstico

Para ver exatamente o que a interface recebe, sem abrir a tela:

```bash
evo.exe --dump-frame frame.json
```

Grava um quadro de telemetria completo (CPU, GPU, memória, volumes, rede,
fans, sensores, processos, mídia e estado da ponte) e sai. É o jeito rápido
de descobrir se um sensor está faltando por falta de privilégio ou porque o
hardware não expõe aquela leitura.

## Privilégio de administrador

Sem elevação o EVO funciona, mas parte dos sensores não existe:

| Leitura | Sem admin | Com admin |
|---|---|---|
| Carga de CPU, por núcleo, memória, volumes, rede, processos | sim | sim |
| GPU: carga, temperatura, hotspot, VRAM, clock, potência, fans | sim | sim |
| **Temperatura e potência da CPU** | não | sim |
| **Temperatura SMART dos volumes** | não | sim |

Isso não é limitação do EVO: o LibreHardwareMonitor precisa carregar um
driver de kernel para ler os registradores do processador. Quando o dado não
existe, a interface mostra `--` ou "sensor indisponível" em vez de zero, e a
tela de configurações explica o motivo.

Para liberar tudo, abra o EVO como administrador. Se quiser isso sempre e sem
prompt de UAC toda vez, crie uma tarefa agendada com "executar com privilégios
mais altos" apontando para o executável.

## Notificações

Os avisos saem da telemetria real (`src/lib/alerts.ts`): sensor acima de
80 °C, volume com 92% ou mais ocupado, memória em 90%, ponte de sensores
sem resposta e falta de elevação. Cada aviso tem uma *condição*, não uma
ocorrência: enquanto a condição vale, ele não se repete; some e volta,
avisa de novo.

- **Pop-up** no canto superior direito, 6,5 s, ou até tocar nele.
- **Som** curto sintetizado na WebAudio (`src/lib/sound.ts`), sem arquivo:
  duas senoides com ataque de 14 ms, passa-baixa em 2,2 kHz e pico perto
  de -21 dBFS. Um toque por lote, então três avisos juntos não viram três
  bipes. Desligável em Configurações > Notificações.
- **Lista** no painel rápido, com botão de limpar (também em
  Configurações > Notificações). Limpar não faz a condição atual avisar de
  novo: ela continua marcada como conhecida.

O que já estava acontecendo quando o EVO abriu entra na lista **sem** som e
sem pop-up: é estado, não novidade.

O Chromium só libera áudio depois de um gesto do usuário, e um painel de
segundo monitor pode passar o dia sem receber nenhum. Por isso o `main.rs`
acrescenta `--autoplay-policy=no-user-gesture-required` aos argumentos do
WebView2 (concatenando, para não derrubar um `--remote-debugging-port` de
depuração), e a interface ainda arma um destravamento no primeiro toque
para o caso de rodar fora do Tauri.

## Idioma

Português e inglês, em Configurações > Aparência. A escolha é persistida e
vale para toda a interface, inclusive nomes de dia e mês, que são tabelas
próprias em `src/lib/format.ts` (o `Intl` devolve "sáb." e "Sat", com ponto
sobrando e largura variável; aqui as duas línguas têm a mesma métrica).

O dicionário fica em `src/lib/i18n.ts`, com o inglês como fonte da verdade:
o tipo `Key` sai dele, então chave nova sem par em português não compila.
Sigla de hardware não se traduz (CPU, GPU, VRAM, RPM, SMART, SMTC); rótulo
lido pelo usuário, sim.

## Tema

Escuro (padrão) e claro, em Configurações > Aparência. Nenhum componente
decide cor por tema — todos consomem variáveis CSS que `theme.css` redefine
sob `:root[data-theme="light"]`; a troca só grava `document.documentElement
.dataset.theme` (mesmo padrão do idioma).

Dois tokens carregam o grosso da conversão:

- `--evo-ink-rgb`: o triplo R,G,B por trás de `--evo-ink`, para montar
  `rgba(var(--evo-ink-rgb), A)` com qualquer opacidade sem duplicar bloco de
  CSS por tema.
- `--evo-surface-rgb`: a tinta dos painéis de vidro, bordas e traços. Branco
  sobre o fundo escuro, tinta azul-marinho sobre o claro — o mesmo "vidro
  fosco" dos dois lados, só invertido. `--evo-glass*` já é montado a partir
  dele, então `.glass` e a maioria dos painéis herdam o tema de graça.

Preenchimento de barra, linha de gráfico e ícone de clima continuam na cor
de destaque literal nos dois temas (uma linha azul num gráfico é normal em
qualquer fundo); só texto solto sobre painel usa as variantes `--evo-*-text`
(`cpu`, `gpu`, `mem`, `warn`, `danger`), que trocam de tom para continuar
legível no claro. O orbe (`Orb.tsx`) é a exceção deliberada: a esfera tem seu
próprio material nos dois temas (ver "Orbes" abaixo). Arco, ticks do
mostrador e texto acompanham o tema (ticks e o degradê do número usam
`--evo-ink-rgb`; o arco continua saturado nos dois, como qualquer
preenchimento de medidor).

## Orbes

Os três medidores da Home (`Orb.tsx`) são esferas, não discos: há **uma única
fonte de luz**, no alto à esquerda, e todas as camadas obedecem a ela. A
direção mora em uma constante só (`LIGHT`, em porcentagem da caixa) — mudar
esse par gira a iluminação inteira sem desmontar o resto.

O corpo é um `radial-gradient` deslocado para a luz, com três paradas por
tom: `lit` onde a luz bate, `core` no meio, `shade` no lado oposto. Ele usa
`farthest-side` de propósito: no padrão (`farthest-corner`) os 100% caem no
canto da caixa, fora do círculo, e o lado na sombra nunca chega a escurecer.

Por cima vêm quatro camadas de `box-shadow`, nesta ordem (a primeira é
pintada por último, ou seja, fica no topo):

1. **fio de luz** na borda que a fonte atinge de raspão;
2. **contorno** (`rim`) na borda oposta à luz — é o que mais vende esfera:
   sem ele o lado escuro encosta no fundo e a silhueta some;
3. **terminador**, aprofundando a passagem de luz para sombra;
4. **preenchimento ambiente** no lado aceso, e a sombra projetada apoiando a
   esfera no painel.

Mais o brilho especular, que fica *dentro* do núcleo (e não sobre o widget
inteiro) para o recorte prendê-lo ao vidro em vez de deixá-lo escorrer por
cima do arco.

Trocar de tema troca o **material** da esfera, nunca a direção da luz: no
escuro é um vidro escuro quase opaco, no claro uma pérola leitosa tingida do
mesmo tom. Dois ajustes que o tema claro exigiu e valem registro: o
preenchimento ambiente entra bem mais fraco (com muito branco a esfera lava
por inteiro e volta a parecer um disco) e o contorno é azulado em vez de
branco — branco cairia exatamente onde a sombra devia ser mais funda e
apagaria o volume que ela acabou de criar.

O material da esfera mora em `sphereFace()` e `SphereSheen`, exportados por
`Orb.tsx`, porque os anéis menores usam o mesmo vidro no miolo: memória (Home
avançada) e gráficos (Monitor). Os dois tinham um azul-noite literal ali
dentro, que no tema claro virava um disco preto e chapado com a leitura
sumindo. `sphereFace` recebe o diâmetro do **núcleo** e reescala as camadas a
partir dele (280px no orbe padrão de 330), então a mesma iluminação serve a um
miolo de 82px sem reescrever nada.

O medidor inteiro (mostrador, arco e esfera) é o `SphereGauge`, e o `<Orb>` é
ele em 330px com o conteúdo do vidro e a legenda em volta. **Um desenho só, em
duas escalas**, e não dois parecidos: quando eram dois, o pequeno tinha a
bitola de arco quase três vezes maior em proporção e virava uma rosquinha com
um vidro dentro, enquanto o grande é uma esfera com um fio de luz correndo
rente a ela. Lado a lado não pareciam o mesmo aparelho.

Toda medida sai de `size` pela unidade do desenho original de 330px, então
encolher não redesenha nada. O que muda com o tamanho é só densidade: abaixo de
240px as 60 marcas curtas do mostrador viram serrilha e ficam só as 12 longas,
abaixo de 92px o mostrador some, e a aura (que ocupa 16% para fora) só existe
no tamanho grande. A luz de retorno do arco na base do vidro é o que costura as
duas peças; sem ela o arco lê como adesivo colado em volta.

A cor do arco vem do tom e vira laranja sozinha acima de 90%, a mesma regra de
aviso do orbe grande. O cartão de gráficos tinha laranja fixo, que competia com
a temperatura ao lado, justamente quem usa essa cor para dizer "quente"; quem
precisar de uma paleta própria ainda pode passar `arc`.

**Armadilha de `conic-gradient`, custou uma sessão de depuração:** `from
-90deg` **não** coloca o zero no topo, coloca às 9 horas. O zero do
conic-gradient já é o topo, e `from` gira o gradiente a partir dali. Todos os
arcos (orbe grande incluído) começavam na esquerda, o que fazia o medidor
parecer desalinhado sem que nenhuma conta estivesse errada: as paradas
resolvidas batiam com o valor, e a ponta girada por `rotate` caía no lugar
certo enquanto o arco não. O correto é `from 0deg`. Para as marcações do
mostrador não muda nada (o padrão se repete a cada 6deg e 30deg, e -90 é
múltiplo dos dois), mas o arco depende do ponto de partida.

**Armadilha já caída uma vez:** cada tela passava seu próprio gradiente de
fundo *literal e opaco* para `ScreenFrame` (`background="radial-gradient(
...),linear-gradient(...#02060f 100%)"`). Trocar o tema não tinha efeito
nenhum nessas seis telas — o fundo ficava escuro por baixo de um texto que
virou escuro também, ilegível. A correção foi trocar a base sólida de cada
gradiente por `var(--evo-bg-grid)` (já tematizado), mantendo só o brilho de
cor de cada tela como camada literal por cima. Qualquer `background` novo
passado a `ScreenFrame` precisa seguir esse padrão, nunca hexadecimal cru.

## Fundo animado

Três manchas de luz (`Aurora.tsx` + `.evo-aurora*` em `theme.css`) derivam
bem devagar atrás do conteúdo, montadas uma vez em `ScreenFrame` (cobre seis
telas) e em `Home.tsx`. Só `translate` e `opacity` são animados — o blur é
fixo, na regra da casa que evita repintar camada com sombra a cada quadro.
`mix-blend-mode` inverte o efeito por tema: `screen` clareia sobre o fundo
escuro, `multiply` tinge em vez de estourar para branco sobre o claro.

## Botões

Todo alvo de toque é `.tap` (mínimo de 52px no palco) e toda superfície de
botão é `.btn`, ambos em `theme.css`. A geometria continua no estilo inline de
cada componente; a classe cuida do resto: vidro, borda, fio de luz no topo,
sombra, hover, toque e tema. Variantes: `--circle`, `--flat` (sem sombra
projetada, para botões empilhados dentro de um painel), `--strong`, `--on`
(ligado ou selecionado, com brilho azul), `--danger`, `--accent` (o play
sólido) e `--seg` (item de grupo exclusivo).

Apertar tem três camadas:

1. a peça **afunda**: `translate: 0 2px` e a sombra externa vira interna
   (`--evo-btn-sunk`), como se entrasse no vidro;
2. um **vidro fino acende** sob o ponteiro (`.tap::before`), que também é o
   estado de hover;
3. um **halo se abre** a partir do ponto exato em que o dedo encostou
   (`.tap::after`).

O halo é CSS puro. `lib/press.ts` só escreve `--evo-tap-x/y` (em % da caixa)
no `pointerdown` e reinicia a animação; é um ouvinte único, em captura, para o
app inteiro, então botão novo já nasce com o efeito. O raio mora em
`--evo-tap-r`, registrado com `@property` pelo mesmo motivo do arco do orbe:
custom property sem tipo não interpola, e o gradiente saltaria de zero ao
tamanho final. Medir a elipse em % da própria caixa faz o mesmo gradiente
servir ao botão redondo de 52px e ao cartão de 300px.

Detalhes que custaram uma rodada de screenshot:

- As duas camadas de luz são pseudo-elementos com `z-index: -1` e `.tap` tem
  `isolation: isolate`. Sem isolar, o pseudo negativo cairia atrás do botão;
  sem o `z-index: -1`, ele lavaria o ícone, já que elemento posicionado pinta
  por cima de conteúdo em fluxo.
- **Entrada animada com `animation-fill-mode: both` mata o toque.** O quadro
  final da entrada (`translate: 0 0`) fica valendo para sempre e vence a
  declaração do `:active`, então o botão simplesmente não afunda mais. Vale
  para os cartões do painel rápido e para o pop-up de notificação: os dois
  usam `backwards`. Só a *saída* precisa de `both`, para segurar o quadro
  final até desmontar.
- **Borda transparente em peça com fundo em degradê deixa franja.** O botão
  sólido de destaque herdava `border: 1px solid` de `.btn` e só zerava a cor.
  O antialias da curva entra duas vezes (recorte do fundo e borda), e sobra um
  anel lavado na circunferência, visível nos dois temas. A correção é `border:
  none`, não `border-color: transparent`.
- No tema claro as camadas entram bem mais fracas e apertar **escurece**
  (`brightness(.97)`) em vez de clarear: a mesma opacidade que vira um brilho
  bonito sobre fundo escuro vira um borrão de tinta sobre branco.
- Onde o alvo é maior que a peça visível, o halo aparece como moldura sobrando
  em volta. É o caso do interruptor (trilha de 42px dentro de um alvo de 52px),
  que por isso desliga as duas camadas e responde encolhendo o polegar.

## Preferências

Ficam em `%APPDATA%/com.evo.headunit/settings.json`: monitor, tela cheia,
modo da Home, unidade de temperatura, intervalo de amostragem, brilho da
superfície, escurecimento noturno, autostart, localização do clima, idioma,
tema e som de notificação.

A curva de fan fica em `localStorage`, por ser preferência só da interface.

## Player

**Contagem dos segundos.** O SMTC não entrega um relógio: entrega a última
posição publicada pela fonte e quando ela foi publicada
(`TimelineProperties.LastUpdatedTime`). O Spotify republica a cada segundo e a
diferença some, mas navegador costuma publicar uma vez por faixa: lida crua, a
posição fica parada e dá um pulo de minutos quando a fonte enfim publica de
novo. Então o lado nativo soma o tempo decorrido até o instante da leitura
(`media::advance`, com testes em `cargo test`) e a interface continua a conta
entre as leituras.

Em quem acreditar, do lado da interface (`src/lib/nowplaying.ts`): publicação
nova da fonte é verdade, inclusive quando volta a zero, que é repetir a faixa;
sem publicação nova, quem conta é o relógio local. Zerar posição *e* duração é
o jeito de a fonte dizer "não sei", não "voltei ao início", e nesse caso o
relógio local segue valendo. Diferença menor que 1,5 s não faz a barra pular.

**Transporte.** Entre o toque e a confirmação passam algumas centenas de
milissegundos, e três coisas cobrem essa janela:

1. O comando vai para uma fila e o `invoke` volta na hora, em vez de bloquear
   enquanto o player responde. Quem aplica é a thread do SMTC, que é a dona do
   apartamento COM.
2. Aplicado o comando, a leitura acontece na mesma volta e passa a 120 ms por
   1,2 s, porque player nenhum troca de estado instantaneamente.
3. O ícone obedece ao toque na hora e reconcilia com o SMTC depois (medido:
   ~32 ms para virar, contra o ciclo inteiro antes). Se nada confirmar em
   2,5 s, o pedido expira e a tela volta a mostrar o que o SMTC diz.

Faixa nova, play/pause e troca de fonte saem por um evento próprio
(`evo://media`) em vez de esperar o quadro de telemetria; o quadro continua
levando a mídia junto e a interface fica com a leitura mais recente das duas.
O que muda *fora* do EVO (pausar pelo teclado) ainda depende do ciclo de
leitura, hoje em 750 ms.

**Arrastar a barra.** A linha do tempo (`Seekbar.tsx`, usada pela tela de
Mídia e pela Home avançada) aceita toque e arrasto: o alvo só é enviado ao
soltar, então arrastar por dez segundos não vira dez comandos de seek. Enquanto
o dedo está em cima quem manda é ele, e não o relógio, senão a marca brigaria
com a contagem que continua correndo por baixo; o rótulo da esquerda passa a
mostrar o alvo, não o tempo atual.

Do lado nativo o seek sai pela mesma fila do transporte
(`TryChangePlaybackPositionAsync`), pelo mesmo motivo: soltar o dedo não pode
esperar o player responder. E a mesma janela cega do play/pause vale aqui, só
que pesa mais, porque ver o marcador voltar por meio segundo parece que o toque
não pegou. Então a posição pedida manda até a fonte publicar a dela; se o
player ignorar o pedido, ninguém confirma, o pedido expira em 2,5 s e a barra
volta a contar a verdade.

Nem toda fonte aceita: `IsPlaybackPositionEnabled` do SMTC diz quais, e isso
chega à interface como `canSeek`. Sem ele a barra continua sendo só leitura,
com a mesma aparência de antes. Oferecer um controle que o player vai ignorar
seria pior do que não oferecer.

**Título comprido.** O SMTC entrega o título como a fonte publicou, e uma
sessão de navegador publica a linha inteira do vídeo ("... (Official
Visualizer) | Full Album Stream"). Cortar com reticências escondia o nome da
faixa, então título e artista passam por `Marquee.tsx`: cabendo, é um `<div>`
comum; não cabendo, o texto é duplicado e a faixa desliza em laço, como painel
de rádio. O deslize é exatamente a largura de uma cópia mais o vão, então o
quadro em que a animação reinicia é idêntico ao anterior e o laço não tem
emenda; a pausa no começo do ciclo dá tempo de ler antes de andar. Há um corte
duro de 96 caracteres antes disso, para um parágrafo publicado como título não
virar uma tira de dois metros, e um esmaecimento nas pontas para a letra não
ser cortada ao meio pela borda da caixa. Cabendo o texto, nada anima: o painel
fica ligado o dia inteiro e não vale gastar quadro com título curto.

## O que é dado real e o que não é

Tudo que aparece na interface vem de uma fonte real. Onde a fonte não existe,
o espaço diz isso em vez de preencher com número inventado. Pontos em que o
resultado difere do mockup, e por quê:

- **Agenda / "next event"**: não há fonte de calendário conectada. O cartão da
  Home avançada mostra os processos que estão puxando a máquina.
- **Fila e letra da música**: o SMTC do Windows não expõe nenhum dos dois. A
  tela de mídia mostra os dados da sessão que ele realmente entrega.
- **Posição da faixa em fonte de navegador**: o SMTC só sabe a posição se o
  player publicar. Aplicativos nativos (Spotify e afins) publicam; navegador
  é irregular, e YouTube no Firefox frequentemente manda `EndTime`,
  `MinSeekTime` e `MaxSeekTime` todos zerados. Quando a fonte publica ao menos
  uma vez, a seção "Player" acima explica como o relógio continua andando.
  Quando ela nunca publica, a tela diz que a fonte não informa a posição, em
  vez de mostrar uma barra travada em `0:00`.
- **Latência, IP e uso de rede por aplicativo**: exigem captura por conexão,
  fora do que a ponte coleta. A tela de rede mostra throughput real,
  histórico, adaptador e consumo de memória por processo.
- **Controle de fan**: a curva é editável e persistida, mas não é aplicada.
  Escrever rotação exige elevação e um controlador gravável; o ponto azul
  marca onde a máquina está operando agora.
- **Iluminação RGB**: depende do OpenRGB com o servidor SDK ligado. Sem ele o
  módulo se declara desconectado.
- **Overlay de FPS**: medir quadros de outro processo exige integração tipo
  PresentMon, fora do escopo.
- **Grade de apps**: não existe tela de apps no escopo, então o dock traz os
  seis destinos que existem em vez de um botão morto.

## Ícone

A marca é o conceito "Sweep": arco de bitola preenchendo do zero e agulha
saindo do cubo central. Duas formas, nenhuma letra. Azul da marca `#1c4fd6`.

| Arquivo | Papel |
|---|---|
| `src-tauri/icon.svg` | marca mestre, usada de 32px para cima |
| `src-tauri/icon-small.svg` | variante chapada, usada de 16 a 24px |
| `src-tauri/app-icon.png` | rasterização 1024 do mestre, entrada do `tauri icon` |
| `src-tauri/icons/` | conjunto gerado (PNG, .ico, .icns) |
| `src/components/Mark.tsx` | a mesma arte dentro do app |

Dentro da interface a marca aparece na barra de status de todas as telas (no
lugar do bloco de gradiente do mockup) e no centro do splash, onde o arco que
gira por fora é o mesmo gesto do símbolo, numa volta maior. É SVG inline, e
não `<img src="icon.svg">`, para herdar tamanho e cor sem requisição e para
os `id` dos gradientes não colidirem entre cópias.

Duas artes porque uma só não serve os dois extremos: a 16px o gradiente vira
uma cor média, os traços finos somem e as duas metades do arco viram uma
mancha. A variante pequena usa cor chapada, traço mais grosso, menos margem
e trilho mais claro. O `.ico` do Windows carrega as duas: 16/20/24 da
variante chapada, 32 a 256 do mestre.

Depois de mexer em qualquer um dos SVG, regere tudo com:

```bash
pwsh tools/build-icons.ps1
```

O script rasteriza os dois SVG (Edge ou Chrome headless), roda o `tauri icon`
e remonta o `.ico`. O último passo é necessário porque o `tauri icon` gera o
`.ico` reduzindo uma arte só, e a versão de 16px sai ilegível.

## Fontes

`Sora` e `JetBrains Mono` são embutidas em `src/fonts/` (subconjuntos latin e
latin-ext extraídos do próprio mockup). O app não faz requisição de fonte em
runtime.

O único acesso de rede é o clima, na Open-Meteo, que não pede chave de API e
pode ser desligado nas configurações. A CSP em `tauri.conf.json` só permite
esse host.
