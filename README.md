<div align="center">

# EVO

**Painel multimídia do PC para um segundo monitor.**

Roda em tela cheia, sem borda, mostrando dados reais da máquina
com a linguagem visual de uma central de carro.

[![Licença MIT](https://img.shields.io/badge/licen%C3%A7a-MIT-1c4fd6?style=flat-square)](LICENSE)
[![Windows](https://img.shields.io/badge/plataforma-Windows%2010%2F11-0b7ec8?style=flat-square)](#requisitos)
[![Tauri](https://img.shields.io/badge/Tauri-2-24c8db?style=flat-square)](https://tauri.app)
[![React](https://img.shields.io/badge/React-18-61dafb?style=flat-square)](https://react.dev)
[![Instalador](https://img.shields.io/badge/instalador-2.3%20MB-3ba55d?style=flat-square)](../../releases/latest)

<img src="docs/screenshots/home.png" alt="Tela inicial do EVO" width="900">

</div>

## Instalação

Baixe o `EVO_1.0.0_x64-setup.exe` na [página de releases](../../releases/latest) e execute.
A instalação é por usuário, sem UAC. Depois é só escolher o monitor em Configurações.

## Telas

| Monitor do sistema | Mídia |
|---|---|
| <img src="docs/screenshots/monitor.png" alt="Monitor do sistema"> | <img src="docs/screenshots/media.png" alt="Player de mídia"> |
| Carga e temperatura em 60 s, uso por núcleo, lista de sensores e processos no topo. | Faixa atual pelo SMTC do Windows, com capa, transporte e barra arrastável. |

| Rede | Armazenamento |
|---|---|
| <img src="docs/screenshots/network.png" alt="Tela de rede"> | <img src="docs/screenshots/storage.png" alt="Tela de armazenamento"> |
| Throughput real, histórico, adaptador e consumo de memória por processo. | Ocupação e temperatura SMART por volume, com atividade de leitura e escrita. |

| Térmico | Configurações |
|---|---|
| <img src="docs/screenshots/cooling.png" alt="Tela de resfriamento"> | <img src="docs/screenshots/settings.png" alt="Tela de configurações"> |
| Curva de fan editável, rotação por ventoinha e zonas de iluminação via OpenRGB. | Monitor, tela cheia, intervalo de leitura, brilho, autostart, idioma e tema. |

Tema claro e escuro, português e inglês, os dois trocáveis em Aparência:

<img src="docs/screenshots/home-claro.png" alt="Tela inicial no tema claro" width="900">

## O que ele lê

| Fonte | Dados |
|---|---|
| `sysinfo` (Rust) | Carga de CPU e por núcleo, memória, volumes, rede, processos, uptime |
| LibreHardwareMonitor (.NET) | Temperatura, potência, clock e rotação de fans de CPU, GPU, placa-mãe e NVMe |
| SMTC (WinRT) | Faixa, artista, capa, posição, estado e comandos de transporte |
| Open-Meteo | Clima da localização escolhida, opcional e desligável |

Nada é inventado: quando o sensor não existe, a tela mostra `--` em vez de zero.

## Como funciona

```
┌─────────────────────────────────────────────────────────┐
│  UI (React + Vite)          src/                        │
│  Palco fixo de 1920x1080 escalado por zoom              │
└───────────────▲─────────────────────────────────────────┘
                │ evento "evo://frame"
┌───────────────┴─────────────────────────────────────────┐
│  Núcleo (Rust + Tauri)      src-tauri/                  │
│  sysinfo, SMTC, janela, monitor, persistência           │
└───────────────▲─────────────────────────────────────────┘
                │ um JSON por linha no stdout
┌───────────────┴─────────────────────────────────────────┐
│  Ponte de sensores (.NET 8)  bridge/                    │
│  LibreHardwareMonitor: temperatura, fan, potência       │
└─────────────────────────────────────────────────────────┘
```

A ponte existe porque o `LibreHardwareMonitorLib` é .NET e é a fonte mais
completa de sensores no Windows. O núcleo em Rust sobe a ponte como processo
filho, lê o stdout e reinicia com espera crescente se ela cair.

## Custo em repouso

Ryzen 5 5600, amostragem em 500 ms, 20 s de média:

| Métrica | Valor |
|---|---|
| CPU (máquina inteira) | 0,8 % |
| Memória privada, total | 361 MB |
| Executável | 3,4 MB |
| Instalador | 2,3 MB |

Subir o intervalo para 1 s nas configurações derruba ainda mais a CPU.

## Privilégio de administrador

Sem elevação o EVO funciona, mas parte dos sensores não existe:

| Leitura | Sem admin | Com admin |
|---|---|---|
| CPU, memória, volumes, rede, processos | sim | sim |
| GPU: carga, temperatura, VRAM, clock, potência, fans | sim | sim |
| Temperatura e potência da CPU | não | sim |
| Temperatura SMART dos volumes | não | sim |

O LibreHardwareMonitor precisa carregar um driver de kernel para ler os
registradores do processador. Para liberar tudo, abra o EVO como administrador.

## Requisitos

Windows 10 ou 11 (x64) e WebView2, já presente no Windows 11.

Para compilar: Node 18+, Rust (MSVC) e .NET 8 SDK.

## Rodando o código

```bash
npm install
```

Compilar a ponte de sensores, necessário uma vez e a cada mudança em `bridge/`:

```bash
npm run bridge:build
```

Desenvolvimento, com a janela real do app:

```bash
npm run start
```

Gerar o instalador:

```bash
npm run dist
```

Abrir só a interface no navegador, sem Tauri, para mexer no visual. Nesse modo
não há acesso a sensores, então entra um gerador de demonstração usado apenas
fora do Tauri:

```bash
npm run dev
```

## Diagnóstico

```bash
evo.exe --dump-frame frame.json
```

Grava um quadro de telemetria completo e sai. É o jeito rápido de descobrir se
um sensor está faltando por falta de privilégio ou porque o hardware não expõe
aquela leitura.

## Fora do escopo

Controle de fan é editável e persistido, mas não aplicado: escrever rotação
exige elevação e um controlador gravável. Iluminação RGB depende do OpenRGB com
o servidor SDK ligado. Overlay de FPS, latência de rede e uso de rede por
aplicativo não estão incluídos.

## Preferências

Ficam em `%APPDATA%/com.evo.headunit/settings.json`. A curva de fan fica em
`localStorage`, por ser preferência só da interface.

O único acesso de rede é o clima, na Open-Meteo, que não pede chave de API e
pode ser desligado. A CSP em `tauri.conf.json` só permite esse host. As fontes
são embutidas, então o app não faz requisição de fonte em runtime.

## Notas técnicas

Decisões de implementação, armadilhas e o detalhe de cada subsistema (orbes,
tema, player, notificações, ícone) estão em
[docs/notas-tecnicas.md](docs/notas-tecnicas.md).

## Licença

[MIT](LICENSE).

## Autor

João Pedro Villas Boas de Carvalho ([@johncarvalhonx](https://github.com/johncarvalhonx))
