/**
 * ============================================================================
 * INPUT.JS - LOGOS PIANO SIMULATOR
 * Módulo de Captura e Normalização de Entradas
 * Gerencia teclado físico (PC), mouse, touch multitouch e Pointer Events.
 * ============================================================================
 */

class InputHandler {
  constructor() {
    this.callbacks = {
      onNoteDown: () => {},
      onNoteUp: () => {},
      onSustainToggle: () => {}
    };

    // Mapeamento de teclas físicas pressionadas para evitar efeito 'repeat' do sistema operacional
    this.activePhysicalKeys = new Set();
    
    // Mapeamento de ponteiros de mouse/touch ativos para suporte a drag/slide pelas teclas
    this.isMouseDown = false;
    this.currentHoveredKey = null;

    // Cache do elemento do teclado do piano e das teclas
    this.keyboardBed = null;
    this.keyMapByBinding = new Map(); // Tecla do teclado (ex: "q") -> Elemento DOM
    this.keyMapByNote = new Map();    // Nota (ex: "C4") -> Elemento DOM
  }

  /**
   * Inicializa o módulo de entrada e registra todos os event listeners
   * @param {Object} callbacks - Mapeamento das funções de callback da UI
   */
  init(callbacks) {
    if (callbacks) {
      this.callbacks = { ...this.callbacks, ...callbacks };
    }

    this.keyboardBed = document.getElementById('piano-keyboard');
    this.cacheKeyMaps();
    
    this.registerKeyboardListeners();
    this.registerPointerListeners();
  }

  /**
   * Mapeia os elementos DOM das teclas no Map para busca instantânea em O(1)
   */
  cacheKeyMaps() {
    const keyElements = document.querySelectorAll('.piano-key');

    keyElements.forEach(keyEl => {
      const binding = keyEl.getAttribute('data-key');
      const note = keyEl.getAttribute('data-note');

      if (binding) {
        this.keyMapByBinding.set(binding.toLowerCase(), keyEl);
      }
      if (note) {
        this.keyMapByNote.set(note, keyEl);
      }
    });
  }

  /**
   * Registra os eventos globais do teclado do computador
   */
  registerKeyboardListeners() {
    window.addEventListener('keydown', (e) => {
      // Ignora digitação se o usuário estiver focado em campos de formulário
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName)) return;

      const key = e.key.toLowerCase();

      // Atalho rápido do Teclado: Barra de Espaço alterna o Sustain
      if (e.code === 'Space') {
        e.preventDefault();
        if (!this.activePhysicalKeys.has('Space')) {
          this.activePhysicalKeys.add('Space');
          this.callbacks.onSustainToggle(true);
        }
        return;
      }

      // Evita disparos repetidos caso a tecla continue pressionada (Auto-repeat)
      if (e.repeat || this.activePhysicalKeys.has(key)) return;

      const keyEl = this.keyMapByBinding.get(key);
      if (keyEl) {
        e.preventDefault();
        this.activePhysicalKeys.add(key);

        const note = keyEl.getAttribute('data-note');
        const freq = parseFloat(keyEl.getAttribute('data-freq'));

        this.callbacks.onNoteDown(note, freq, keyEl);
      }
    });

    window.addEventListener('keyup', (e) => {
      const key = e.key.toLowerCase();

      if (e.code === 'Space') {
        e.preventDefault();
        this.activePhysicalKeys.delete('Space');
        this.callbacks.onSustainToggle(false);
        return;
      }

      if (this.activePhysicalKeys.has(key)) {
        this.activePhysicalKeys.delete(key);

        const keyEl = this.keyMapByBinding.get(key);
        if (keyEl) {
          const note = keyEl.getAttribute('data-note');
          this.callbacks.onNoteUp(note, keyEl);
        }
      }
    });

    // Se a janela perder o foco, limpa todas as teclas presas
    window.addEventListener('blur', () => this.releaseAllKeys());
  }

  /**
   * Registra eventos de Ponteiro (Mouse e Touch) com suporte a slide/glissando
   */
  registerPointerListeners() {
    if (!this.keyboardBed) return;

    // Disparado ao pressionar o clique/touch no teclado
    this.keyboardBed.addEventListener('pointerdown', (e) => {
      const keyEl = e.target.closest('.piano-key');
      if (!keyEl) return;

      this.isMouseDown = true;
      this.keyboardBed.setPointerCapture(e.pointerId);
      
      this.triggerKeyOn(keyEl);
    });

    // Suporte a Glissando (deslizar o ponteiro pressionado entre teclas)
    this.keyboardBed.addEventListener('pointermove', (e) => {
      if (!this.isMouseDown) return;

      // Obtém o elemento exatamente sob as coordenadas x, y do ponteiro
      const targetEl = document.elementFromPoint(e.clientX, e.clientY);
      const keyEl = targetEl ? targetEl.closest('.piano-key') : null;

      if (keyEl && keyEl !== this.currentHoveredKey) {
        if (this.currentHoveredKey) {
          this.triggerKeyOff(this.currentHoveredKey);
        }
        this.triggerKeyOn(keyEl);
      } else if (!keyEl && this.currentHoveredKey) {
        this.triggerKeyOff(this.currentHoveredKey);
        this.currentHoveredKey = null;
      }
    });

    // Liberação de ponteiro
    const handlePointerUp = (e) => {
      if (!this.isMouseDown) return;

      this.isMouseDown = false;
      if (this.currentHoveredKey) {
        this.triggerKeyOff(this.currentHoveredKey);
        this.currentHoveredKey = null;
      }

      try {
        if (this.keyboardBed.hasPointerCapture(e.pointerId)) {
          this.keyboardBed.releasePointerCapture(e.pointerId);
        }
      } catch (err) {
        // Ignora em navegadores sem suporte estrito a PointerCapture
      }
    };

    this.keyboardBed.addEventListener('pointerup', handlePointerUp);
    this.keyboardBed.addEventListener('pointercancel', handlePointerUp);
  }

  /**
   * Aciona o toque da nota para um elemento de tecla
   */
  triggerKeyOn(keyEl) {
    this.currentHoveredKey = keyEl;
    const note = keyEl.getAttribute('data-note');
    const freq = parseFloat(keyEl.getAttribute('data-freq'));

    this.callbacks.onNoteDown(note, freq, keyEl);
  }

  /**
   * Libera a nota para um elemento de tecla
   */
  triggerKeyOff(keyEl) {
    const note = keyEl.getAttribute('data-note');
    this.callbacks.onNoteUp(note, keyEl);
  }

  /**
   * Libera o estado de todas as teclas para evitar notas presas
   */
  releaseAllKeys() {
    this.activePhysicalKeys.forEach((key) => {
      const keyEl = this.keyMapByBinding.get(key);
      if (keyEl) {
        const note = keyEl.getAttribute('data-note');
        this.callbacks.onNoteUp(note, keyEl);
      }
    });
    
    this.activePhysicalKeys.clear();

    if (this.currentHoveredKey) {
      this.triggerKeyOff(this.currentHoveredKey);
      this.currentHoveredKey = null;
    }
    this.isMouseDown = false;
  }
}

// Instância global exportada do gerenciador de entradas
window.inputHandler = new InputHandler();