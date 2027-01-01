// Przyciski Wyspy Klocków. Ten plik musi się wczytać przed js/input.js.
globalThis.SZ = globalThis.SZ || {};
SZ.CONTROLS = {
  acts: {
    k1: { jump: ['Space'], build: ['KeyF'], dig: ['KeyG'], prev: ['KeyQ'], next: ['KeyE'] },
    k2: { jump: ['Slash', 'Enter'], build: ['Period'], dig: ['Comma'], prev: ['Semicolon', 'PageUp'], next: ['Quote', 'PageDown'] },
    k3: { jump: ['Numpad0', 'KeyO'], build: ['NumpadAdd', 'KeyP'], dig: ['NumpadEnter', 'BracketLeft'], prev: ['Numpad7', 'KeyU'], next: ['Numpad9', 'BracketRight'] },
  },
  pad: { jump: [0], build: [2], dig: [1], prev: [4], next: [5], start: [9] },
  labels: {
    k1: { jump: 'Spacja', build: 'F', dig: 'G', prev: 'Q', next: 'E' },
    k2: { jump: '/', build: '.', dig: ',', prev: ';', next: "'" },
    k3: { jump: '0', build: '+', dig: 'Enter', prev: '7', next: '9', alt: 'Na laptopie: I J K L, skok O, buduj P, kop [' },
    pad: { jump: 'A', build: 'X', dig: 'B', prev: 'LB', next: 'RB' },
  },
};
