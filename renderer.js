const { ipcRenderer } = require('electron');

class TypingApp {
  constructor() {
    this.textDisplay = document.getElementById('text-display');
    this.settingsPanel = document.getElementById('settings-panel');
    this.customFonts = new Map();
    this.audioContext = null;
    this.typingSoundEnabled = true;
    
    this.initializeElements();
    this.setupEventListeners();
    this.loadSettings();
    this.initializeAudio();
  }

  initializeElements() {
    this.fontSizeSlider = document.getElementById('font-size');
    this.fontSizeValue = document.getElementById('font-size-value');
    this.fontFamilySelect = document.getElementById('font-family');
    this.textColorInput = document.getElementById('text-color');
    this.backgroundColorInput = document.getElementById('background-color');
    this.typingSoundCheckbox = document.getElementById('typing-sound');
    this.rtlModeCheckbox = document.getElementById('rtl-mode');
    this.customFontsContainer = document.getElementById('custom-fonts');
  }

  setupEventListeners() {
    // Right-click to show settings
    document.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      this.showSettings();
    });

    // Clear button
    document.getElementById('clear-btn').addEventListener('click', () => {
      this.clearText();
    });

    // Exit button
    document.getElementById('exit-btn').addEventListener('click', () => {
      window.close();
    });

    // Close settings
    document.getElementById('close-settings').addEventListener('click', () => {
      this.hideSettings();
    });

    // Reset settings
    document.getElementById('reset-settings').addEventListener('click', () => {
      this.resetSettings();
    });

    // Font size slider
    this.fontSizeSlider.addEventListener('input', (e) => {
      const size = e.target.value;
      this.fontSizeValue.textContent = size + 'px';
      this.textDisplay.style.fontSize = size + 'px';
      this.saveSettings();
    });

    // Font family select
    this.fontFamilySelect.addEventListener('change', (e) => {
      this.textDisplay.style.fontFamily = e.target.value;
      this.saveSettings();
    });

    // Text color
    this.textColorInput.addEventListener('change', (e) => {
      this.textDisplay.style.color = e.target.value;
      this.textDisplay.style.caretColor = e.target.value;
      this.saveSettings();
    });

    // Background color
    this.backgroundColorInput.addEventListener('change', (e) => {
      document.body.style.background = e.target.value;
      this.saveSettings();
    });

    // Typing sound toggle
    this.typingSoundCheckbox.addEventListener('change', (e) => {
      this.typingSoundEnabled = e.target.checked;
      this.saveSettings();
    });

    // RTL mode toggle
    this.rtlModeCheckbox.addEventListener('change', (e) => {
      if (e.target.checked) {
        this.textDisplay.classList.add('rtl');
      } else {
        this.textDisplay.classList.remove('rtl');
      }
      this.saveSettings();
    });

    // Upload font button
    document.getElementById('upload-font').addEventListener('click', () => {
      this.uploadFont();
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.key === ',') {
        e.preventDefault();
        this.showSettings();
      } else if (e.ctrlKey && e.key === 'l') {
        e.preventDefault();
        this.clearText();
      } else if (e.key === 'Escape') {
        if (!this.settingsPanel.classList.contains('hidden')) {
          this.hideSettings();
        } else {
          window.close();
        }
      }
    });

    // Typing sound on keypress
    this.textDisplay.addEventListener('keydown', (e) => {
      if (this.typingSoundEnabled && !e.ctrlKey && !e.altKey && !e.metaKey) {
        this.playTypingSound();
      }
    });

    // Focus on text display
    this.textDisplay.addEventListener('blur', () => {
      setTimeout(() => this.textDisplay.focus(), 10);
    });

    // Settings panel click outside to close
    this.settingsPanel.addEventListener('click', (e) => {
      if (e.target === this.settingsPanel) {
        this.hideSettings();
      }
    });
  }

  initializeAudio() {
    try {
      this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    } catch (error) {
      console.warn('Audio context not supported:', error);
    }
  }

  playTypingSound() {
    if (!this.audioContext || !this.typingSoundEnabled) return;

    try {
      const oscillator = this.audioContext.createOscillator();
      const gainNode = this.audioContext.createGain();

      oscillator.connect(gainNode);
      gainNode.connect(this.audioContext.destination);

      // Create a subtle click sound similar to kaypress
      oscillator.frequency.setValueAtTime(800, this.audioContext.currentTime);
      oscillator.frequency.exponentialRampToValueAtTime(400, this.audioContext.currentTime + 0.01);

      gainNode.gain.setValueAtTime(0.1, this.audioContext.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.05);

      oscillator.start(this.audioContext.currentTime);
      oscillator.stop(this.audioContext.currentTime + 0.05);
    } catch (error) {
      console.warn('Error playing typing sound:', error);
    }
  }

  showSettings() {
    this.settingsPanel.classList.remove('hidden');
  }

  hideSettings() {
    this.settingsPanel.classList.add('hidden');
    this.textDisplay.focus();
  }

  clearText() {
    this.textDisplay.innerHTML = '';
    this.textDisplay.focus();
  }

  async uploadFont() {
    try {
      const result = await ipcRenderer.invoke('select-font-file');
      
      if (result.success && !result.canceled) {
        const fontName = result.fontName;
        const fontData = result.fontData;
        
        // Create font face
        const fontFace = new FontFace(fontName, `url(${fontData})`);
        await fontFace.load();
        document.fonts.add(fontFace);
        
        // Store custom font
        this.customFonts.set(fontName, fontData);
        
        // Add to font family select
        const option = document.createElement('option');
        option.value = `"${fontName}", sans-serif`;
        option.textContent = fontName;
        this.fontFamilySelect.appendChild(option);
        
        // Add to custom fonts display
        this.addCustomFontItem(fontName);
        
        this.saveSettings();
      }
    } catch (error) {
      console.error('Error uploading font:', error);
      alert('Error uploading font: ' + error.message);
    }
  }

  addCustomFontItem(fontName) {
    const item = document.createElement('div');
    item.className = 'custom-font-item';
    item.innerHTML = `
      <span>${fontName}</span>
      <div>
        <button onclick="app.previewFont('${fontName}')">Preview</button>
        <button class="remove" onclick="app.removeCustomFont('${fontName}')">Remove</button>
      </div>
    `;
    this.customFontsContainer.appendChild(item);
  }

  previewFont(fontName) {
    this.textDisplay.style.fontFamily = `"${fontName}", sans-serif`;
    this.fontFamilySelect.value = `"${fontName}", sans-serif`;
    this.saveSettings();
  }

  removeCustomFont(fontName) {
    // Remove from custom fonts map
    this.customFonts.delete(fontName);
    
    // Remove from font family select
    const options = this.fontFamilySelect.options;
    for (let i = 0; i < options.length; i++) {
      if (options[i].textContent === fontName) {
        options[i].remove();
        break;
      }
    }
    
    // Remove from custom fonts display
    const items = this.customFontsContainer.children;
    for (let i = 0; i < items.length; i++) {
      if (items[i].querySelector('span').textContent === fontName) {
        items[i].remove();
        break;
      }
    }
    
    // Reset font if currently using removed font
    if (this.textDisplay.style.fontFamily.includes(fontName)) {
      this.textDisplay.style.fontFamily = 'Arial, sans-serif';
      this.fontFamilySelect.value = 'Arial, sans-serif';
    }
    
    this.saveSettings();
  }

  resetSettings() {
    // Reset to default values
    this.fontSizeSlider.value = 64;
    this.fontSizeValue.textContent = '64px';
    this.fontFamilySelect.value = 'Arial, sans-serif';
    this.textColorInput.value = '#ffffff';
    this.backgroundColorInput.value = '#000000';
    this.typingSoundCheckbox.checked = true;
    this.rtlModeCheckbox.checked = false;
    
    // Apply default styles
    this.textDisplay.style.fontSize = '64px';
    this.textDisplay.style.fontFamily = 'Arial, sans-serif';
    this.textDisplay.style.color = '#ffffff';
    this.textDisplay.style.caretColor = '#ffffff';
    this.textDisplay.classList.remove('rtl');
    document.body.style.background = '#000000';
    this.typingSoundEnabled = true;
    
    // Clear custom fonts
    this.customFonts.clear();
    this.customFontsContainer.innerHTML = '';
    
    // Remove custom font options
    const options = Array.from(this.fontFamilySelect.options);
    options.forEach(option => {
      if (!['Arial, sans-serif', "'Courier New', monospace", "'Times New Roman', serif", 
            'Helvetica, sans-serif', 'Georgia, serif', 'Verdana, sans-serif', 
            "'Trebuchet MS', sans-serif", "'Comic Sans MS', cursive"].includes(option.value)) {
        option.remove();
      }
    });
    
    this.saveSettings();
  }

  saveSettings() {
    const settings = {
      fontSize: this.fontSizeSlider.value,
      fontFamily: this.fontFamilySelect.value,
      textColor: this.textColorInput.value,
      backgroundColor: this.backgroundColorInput.value,
      typingSound: this.typingSoundCheckbox.checked,
      rtlMode: this.rtlModeCheckbox.checked,
      customFonts: Array.from(this.customFonts.entries())
    };
    
    localStorage.setItem('typingAppSettings', JSON.stringify(settings));
  }

  async loadSettings() {
    const savedSettings = localStorage.getItem('typingAppSettings');
    if (!savedSettings) return;
    
    try {
      const settings = JSON.parse(savedSettings);
      
      // Apply saved settings
      this.fontSizeSlider.value = settings.fontSize || 64;
      this.fontSizeValue.textContent = (settings.fontSize || 64) + 'px';
      this.fontFamilySelect.value = settings.fontFamily || 'Arial, sans-serif';
      this.textColorInput.value = settings.textColor || '#ffffff';
      this.backgroundColorInput.value = settings.backgroundColor || '#000000';
      this.typingSoundCheckbox.checked = settings.typingSound !== false;
      this.rtlModeCheckbox.checked = settings.rtlMode || false;
      
      // Apply styles
      this.textDisplay.style.fontSize = (settings.fontSize || 64) + 'px';
      this.textDisplay.style.fontFamily = settings.fontFamily || 'Arial, sans-serif';
      this.textDisplay.style.color = settings.textColor || '#ffffff';
      this.textDisplay.style.caretColor = settings.textColor || '#ffffff';
      document.body.style.background = settings.backgroundColor || '#000000';
      this.typingSoundEnabled = settings.typingSound !== false;
      
      if (settings.rtlMode) {
        this.textDisplay.classList.add('rtl');
      }
      
      // Load custom fonts
      if (settings.customFonts && Array.isArray(settings.customFonts)) {
        for (const [fontName, fontData] of settings.customFonts) {
          try {
            const fontFace = new FontFace(fontName, `url(${fontData})`);
            await fontFace.load();
            document.fonts.add(fontFace);
            
            this.customFonts.set(fontName, fontData);
            
            // Add to font family select
            const option = document.createElement('option');
            option.value = `"${fontName}", sans-serif`;
            option.textContent = fontName;
            this.fontFamilySelect.appendChild(option);
            
            // Add to custom fonts display
            this.addCustomFontItem(fontName);
          } catch (error) {
            console.warn('Error loading custom font:', fontName, error);
          }
        }
      }
    } catch (error) {
      console.error('Error loading settings:', error);
    }
  }
}

// Initialize the app
const app = new TypingApp();

// Focus on text display when page loads
window.addEventListener('load', () => {
  app.textDisplay.focus();
})
