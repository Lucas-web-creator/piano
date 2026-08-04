/**
 * ============================================================================
 * AUDIO.JS - LOGOS PIANO SIMULATOR
 * Motor de Áudio baseado em Web Audio API
 * Gerenciamento de AudioContext, Osciladores com Harmônicos, Envelope ADSR,
 * Master Gain Node e Controle de Polifonia / Sustain.
 * ============================================================================
 */

class AudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.activeNotes = new Map(); // Guarda instâncias de vozes ativas: noteName -> { oscillators, gainNode }
    this.sustainedNotes = new Set(); // Guarda notas mantidas pelo pedal de sustain
    this.isPowerOn = false;
    this.sustainActive = false;
    this.volume = 0.8;

    // Parâmetros do Envelope ADSR para Modelagem Acústica de Piano
    this.adsr = {
      attack: 0.005,  // Ataque percussivo imediato do martelo (segundos)
      decay: 1.2,     // Decaimento natural do som da corda
      sustain: 0.15,  // Nível de sustentação após decaimento (0 a 1)
      release: 0.35   // Tempo do abafador tocar na corda ao soltar a tecla
    };
  }

  /**
   * Inicializa o AudioContext (Deve ser invocado por uma ação do usuário)
   */
  init() {
    if (this.ctx) return true;

    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();

      // Master Gain para controle global de volume
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
      this.masterGain.connect(this.ctx.destination);

      this.isPowerOn = true;
      return true;
    } catch (error) {
      console.error('Erro ao inicializar Web Audio API:', error);
      return false;
    }
  }

  /**
   * Garante que o contexto de áudio esteja ativo após políticas de Autoplay
   */
  async ensureAudioContext() {
    if (!this.ctx) {
      this.init();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  /**
   * Toca uma nota com base na frequência em Hz
   * @param {string} note - Nome da nota (ex: "C4")
   * @param {number} freq - Frequência em Hz (ex: 261.63)
   */
  async playNote(note, freq) {
    if (!this.isPowerOn) return;
    await this.ensureAudioContext();

    // Se a nota já estiver tocando, finaliza para reataque limpo
    if (this.activeNotes.has(note)) {
      this.stopNoteImmediate(note);
    }

    const now = this.ctx.currentTime;

    // Node de Ganho Individual para o Envelope ADSR
    const noteGain = this.ctx.createGain();
    
    // Configuração do Envelope ADSR (Attack -> Decay -> Sustain)
    noteGain.gain.setValueAtTime(0, now);
    noteGain.gain.linearRampToValueAtTime(1.0, now + this.adsr.attack);
    noteGain.gain.exponentialRampToValueAtTime(
      Math.max(this.adsr.sustain, 0.001),
      now + this.adsr.attack + this.adsr.decay
    );

    // Síntese Aditiva (Harmônicos para timbre mais rico de piano)
    const oscillators = [];
    const harmonics = [
      { mult: 1, gain: 1.0, type: 'triangle' },   // Fundamental
      { mult: 2, gain: 0.35, type: 'sine' },      // 1ª Oitava
      { mult: 3, gain: 0.15, type: 'sine' },      // 5ª Justa
      { mult: 4, gain: 0.05, type: 'sine' }       // 2ª Oitava
    ];

    harmonics.forEach(h => {
      const osc = this.ctx.createOscillator();
      const oscGain = this.ctx.createGain();

      osc.type = h.type;
      osc.frequency.setValueAtTime(freq * h.mult, now);

      oscGain.gain.setValueAtTime(h.gain, now);

      osc.connect(oscGain);
      oscGain.connect(noteGain);
      osc.start(now);

      oscillators.push(osc);
    });

    noteGain.connect(this.masterGain);

    // Registra a voz ativa no Map
    this.activeNotes.set(note, {
      oscillators,
      noteGain,
      startTime: now
    });

    // Remove da lista de sustentadas se estivesse lá
    this.sustainedNotes.delete(note);
  }

  /**
   * Para uma nota aplicando a curva de Release do abafador
   * @param {string} note - Nome da nota (ex: "C4")
   */
  stopNote(note) {
    if (!this.activeNotes.has(note)) return;

    // Se o pedal de sustain estiver ativo, retém a nota
    if (this.sustainActive) {
      this.sustainedNotes.add(note);
      return;
    }

    this.releaseVoice(note);
  }

  /**
   * Executa a fase de Release de um ganho de voz ativa
   * @param {string} note - Nome da nota
   */
  releaseVoice(note) {
    const voice = this.activeNotes.get(note);
    if (!voice) return;

    const { oscillators, noteGain } = voice;
    const now = this.ctx.currentTime;

    // Cancela agendamentos futuros e aplica Release rápido/suave
    noteGain.gain.cancelScheduledValues(now);
    
    // Evita valores <= 0 para exponentialRampToValueAtTime
    const currentGain = Math.max(noteGain.gain.value, 0.001);
    noteGain.gain.setValueAtTime(currentGain, now);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + this.adsr.release);

    // Para e desconecta os osciladores após o release
    setTimeout(() => {
      oscillators.forEach(osc => {
        try {
          osc.stop();
          osc.disconnect();
        } catch (e) {
          // Ignora caso já esteja interrompido
        }
      });
      noteGain.disconnect();
    }, this.adsr.release * 1000 + 50);

    this.activeNotes.delete(note);
    this.sustainedNotes.delete(note);
  }

  /**
   * Interrompe a nota imediatamente sem release
   */
  stopNoteImmediate(note) {
    const voice = this.activeNotes.get(note);
    if (!voice) return;

    voice.oscillators.forEach(osc => {
      try {
        osc.stop();
        osc.disconnect();
      } catch (e) {}
    });
    voice.noteGain.disconnect();
    this.activeNotes.delete(note);
    this.sustainedNotes.delete(note);
  }

  /**
   * Alterna ou define o pedal de sustain
   * @param {boolean} active 
   */
  setSustain(active) {
    this.sustainActive = active;

    // Se o sustain foi desativado, libera todas as notas que estavam sendo retidas
    if (!active) {
      this.sustainedNotes.forEach(note => {
        this.releaseVoice(note);
      });
      this.sustainedNotes.clear();
    }
  }

  /**
   * Define o volume master (0 a 1)
   * @param {number} value 
   */
  setVolume(value) {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
    }
  }

  /**
   * Retorna a contagem de vozes (osciladores) ativas no momento
   */
  getPolyphonyCount() {
    return this.activeNotes.size;
  }

  /**
   * Alterna o estado do Power do motor de áudio
   */
  togglePower() {
    if (this.isPowerOn) {
      this.activeNotes.forEach((_, note) => this.stopNoteImmediate(note));
      this.isPowerOn = false;
      if (this.ctx) this.ctx.suspend();
    } else {
      this.isPowerOn = true;
      if (this.ctx) this.ctx.resume();
    }
    return this.isPowerOn;
  }
}

// Instância global exportada do motor de áudio
window.audioEngine = new AudioEngine();