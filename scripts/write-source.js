// Grava dentro do app compilado onde está o código-fonte e quando foi compilado.
// O app instalado usa isso para saber se há atualização e para se reconstruir.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const out = path.join(root, 'dist-electron', 'source.json');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify({ projectDir: root, builtAt: Date.now() }, null, 2));
