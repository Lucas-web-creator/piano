# LOGOS Piano Simulator 🎹

> Simulador realista de piano de alta performance desenvolvido para a web utilizando Web Audio API, Vanilla JavaScript, CSS3 3D Transformations e HTML5 Semântico.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![JavaScript](https://img.shields.io/badge/ES6%2B-Vanilla-yellow.svg)
![Web Audio API](https://img.shields.io/badge/Audio-Web%20Audio%20API-orange.svg)
![CSS3](https://img.shields.io/badge/CSS-Grid%20%2F%20Flexbox-blue.svg)

---

## 📋 Visão Geral

O **LOGOS Piano Simulator** é uma aplicação web interativa focada na emulação fiel de um piano acústico/digital. O projeto foi arquitetado sob princípios de modularidade, baixíssima latência e renderização otimizada, eliminando dependências externas ou bibliotecas pesadas.

O motor sintético utiliza a **Web Audio API** nativa para criar sintese aditiva de harmônicos e modelagem acústica via envelope **ADSR** (Attack, Decay, Sustain, Release), proporcionando uma resposta dinâmica ao toque tanto via teclado do computador quanto por dispositivos touch e ponteiros.

---

<img width="1874" height="926" alt="image" src="https://github.com/user-attachments/assets/4b1bcd39-1336-46f9-a43c-aac8c7dadb84" />


## 🛠️ Arquitetura do Sistema

A aplicação adota uma arquitetura em camadas bem delimitadas para garantir a separação de responsabilidades (SoC):

```text
LOGOS Piano Simulator/
│
├── index.html              # Estrutura semântica, marcação ARIA e data-attributes
│
├── css/
│   ├── base.css            # Design System, reset, variáveis globais e painel de controle
│   └── piano.css           # Estilização 3D mecânica das teclas, sombras e respostas visuais
│
└── js/
    ├── audio.js            # Audio Engine (AudioContext, nós de ganho, osciladores e ADSR)
    ├── input.js            # Input Handler (Mapeamento de teclado QWERTY, pointer/touch e glissando)
    └── main.js             # UI Controller (Orquestrador de estado, DOM e monitoramento de voz)
