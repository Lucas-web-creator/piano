/**
 * ============================================================================
 * MAIN.JS - LOGOS PIANO SIMULATOR
 * UI Controller & Orquestrador Central
 * Conecta o AudioEngine, InputHandler, atualizações de DOM e o visor LED.
 * ============================================================================
 */

class UIController {
  constructor() {
    this.audioEngine = window.audioEngine;
    this.inputHandler = window.inputHandler;

    this.currentOctaveShift = 0; // Variação de oitava (-1, 0, +1)
    this.labelsVisible = true;

    // Cache de Elementos DOM
    this.elements = {};
  }

  /**
   * Inicializa a aplicação, mapeando elementos e registrando listeners de UI
   */
  init() {
    this.cacheElements();
    this.registerUIEventListeners();
    this.initInputHandlerCallbacks();
    this.startPolyphonyMonitor();
    
    console.log('Logos Piano Simulator inicializado com sucesso.');
  }

  /**
   * Mapeia todos os elementos dinâmicos do DOM
   */
  cacheElements() {
    // Teclado
    this.elements.keyboardBed = document.getElementById('piano-keyboard');
    this.elements.keys = document.querySelectorAll('.piano-key');

    // Status do Áudio
    this.elements.statusIndicator = document.getElementById('audio-status-indicator');
    this.elements.statusText = document.getElementById('audio-status-text');

    // Painel de Controle - Controles de Áudio/Energia
    this.elements.btnPower = document.getElementById('btn-power');
    this.elements.sliderVolume = document.getElementById('master-volume');
    this.elements.displayVolume = document.getElementById('volume-display');

    // Painel de Controle - Display LED
    this.elements.displayActiveNote = document.getElementById('display-active-note');
    this.elements.displayActiveFreq = document.getElementById('display-active-freq');
    this.elements.displayOctaveInfo = document.getElementById('display-octave-info');
    this.elements.displayPolyphony = document.getElementById('display-polyphony');

    // Painel de Controle - Oitavas, Sustain e Labels
    this.elements.btnOctaveDown = document.getElementById('btn-octave-down');
    this.elements.btnOctaveUp = document.getElementById('btn-octave-up');
    this.elements.octaveCurrentValue = document.getElementById('octave-current-value');

    this.elements.btnSustainToggle = document.getElementById('btn-sustain');
    this.elements.btnToggleLabels = document.getElementById('btn-toggle-labels');

    // Pedais do Gabinete
    this.elements.pedalSustain = document.getElementById('pedal-sustain');
    this.elements.pedalSoft = document.getElementById('pedal-una-corda');
    this.elements.pedalSostenuto = document.getElementById('pedal-sostenuto');
  }

  /**
   * Registra os ouvintes de eventos da interface visual
   */
  registerUIEventListeners() {
    // Botão de Liga/Desliga
    this.elements.btnPower.addEventListener('click', () => {
      const isPowerOn = this.audioEngine.togglePower();
      this.updatePowerUI(isPowerOn);
    });

    // Slider de Volume
    this.elements.sliderVolume.addEventListener('input', (e) => {
      const volValue = parseInt(e.target.value, 10);
      this.elements.displayVolume.textContent = `${volValue}%`;
      this.audioEngine.setVolume(volValue / 100);
    });

    // Botões de Oitava
    this.elements.btnOctaveDown.addEventListener('click', () => this.shiftOctave(-1));
    this.elements.btnOctaveUp.addEventListener('click', () => this.shiftOctave(1));

    // Botão e Pedal de Sustain
    const toggleSustain = () => {
      const newState = !this.audioEngine.sustainActive;
      this.setSustainState(newState);
    };

    this.elements.btnSustainToggle.addEventListener('click', toggleSustain);
    if (this.elements.pedalSustain) {
      this.elements.pedalSustain.addEventListener('click', toggleSustain);
    }

    // Toggle de Exibição das Legendas de Teclas
    this.elements.btnToggleLabels.addEventListener('click', () => {
      this.labelsVisible = !this.labelsVisible;
      if (this.labelsVisible) {
        this.elements.keyboardBed.classList.remove('hide-labels');
        this.elements.btnToggleLabels.classList.add('active');
      } else {
        this.elements.keyboardBed.classList.add('hide-labels');
        this.elements.btnToggleLabels.classList.remove('active');
      }
    });
  }

  /**
   * Conecta os callbacks enviados pelo InputHandler
   */
  initInputHandlerCallbacks() {
    this.inputHandler.init({
      onNoteDown: (note, freq, keyElement) => this.handleNoteDown(note, freq, keyElement),
      onNoteUp: (note, keyElement) => this.handleNoteUp(note, keyElement),
      onSustainToggle: (active) => this.setSustainState(active)
    });
  }

  /**
   * Trata a ação de pressionar uma nota
   */
  handleNoteDown(note, freq, keyElement) {
    if (!this.audioEngine.isPowerOn) {
      // Liga automaticamente o motor na primeira tecla se estiver desligado
      const initialized = this.audioEngine.init();
      if (initialized) this.updatePowerUI(true);
    }

    // Ajusta a frequência base de acordo com a oitava modificada
    const adjustedFreq = freq * Math.pow(2, this.currentOctaveShift);

    // Executa o som
    this.audioEngine.playNote(note, adjustedFreq);

    // Atualização Visual no DOM
    if (keyElement) {
      keyElement.classList.add('pressed');
    }

    // Atualiza Display OLED
    this.elements.displayActiveNote.textContent = note;
    this.elements.displayActiveFreq.textContent = `${adjustedFreq.toFixed(2)} Hz`;
  }

  /**
   * Trata a ação de soltar uma nota
   */
  handleNoteUp(note, keyElement) {
    this.audioEngine.stopNote(note);

    if (keyElement) {
      keyElement.classList.remove('pressed');
    }

    // Se nenhuma nota permanecer ativa, reseta o display LED
    if (this.audioEngine.getPolyphonyCount() === 0) {
      this.elements.displayActiveNote.textContent = '--';
      this.elements.displayActiveFreq.textContent = '0.00 Hz';
    }
  }

  /**
   * Ajusta a variação da oitava global (-1 a +1)
   */
  shiftOctave(delta) {
    const newShift = this.currentOctaveShift + delta;
    if (newShift < -1 || newShift > 1) return; // Limite de 1 oitava para cima/baixo

    this.currentOctaveShift = newShift;
    const baseOctave = 4 + this.currentOctaveShift;

    this.elements.octaveCurrentValue.textContent = baseOctave;
    this.elements.displayOctaveInfo.textContent = `OITAVA BASE: ${baseOctave}`;

    // Habilita/Desabilita os botões nos limites
    this.elements.btnOctaveDown.disabled = (this.currentOctaveShift === -1);
    this.elements.btnOctaveUp.disabled = (this.currentOctaveShift === 1);
  }

  /**
   * Sincroniza o estado visual e lógico do Sustain
   */
  setSustainState(active) {
    this.audioEngine.setSustain(active);

    if (active) {
      this.elements.btnSustainToggle.classList.add('active');
      this.elements.btnSustainToggle.querySelector('.toggle-text').textContent = 'ON';
      if (this.elements.pedalSustain) this.elements.pedalSustain.classList.add('active');
    } else {
      this.elements.btnSustainToggle.classList.remove('active');
      this.elements.btnSustainToggle.querySelector('.toggle-text').textContent = 'OFF';
      if (this.elements.pedalSustain) this.elements.pedalSustain.classList.remove('active');
    }
  }

  /**
   * Atualiza a interface referente ao Power de áudio
   */
  updatePowerUI(isPowerOn) {
    if (isPowerOn) {
      this.elements.statusIndicator.classList.add('active');
      this.elements.statusText.textContent = 'SISTEMA PRONTO';
      this.elements.btnPower.classList.add('active');
    } else {
      this.elements.statusIndicator.classList.remove('active');
      this.elements.statusText.textContent = 'DESLIGADO';
      this.elements.btnPower.classList.remove('active');
      this.elements.displayActiveNote.textContent = '--';
      this.elements.displayActiveFreq.textContent = '0.00 Hz';
    }
  }

  /**
   * Loop de monitoramento de polifonia para o visor LED
   */
  startPolyphonyMonitor() {
    const update = () => {
      if (this.audioEngine && this.elements.displayPolyphony) {
        const voices = this.audioEngine.getPolyphonyCount();
        this.elements.displayPolyphony.textContent = `VOZES: ${voices}`;
      }
      requestAnimationFrame(update);
    };
    requestAnimationFrame(update);
  }
}

// Inicializa a aplicação assim que o DOM estiver pronto
document.addEventListener('DOMContentLoaded', () => {
  window.uiController = new UIController();
  window.uiController.init();
});