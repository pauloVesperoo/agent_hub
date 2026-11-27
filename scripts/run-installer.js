// Abre o instalador recém-gerado (primeira instalação ou reinstalação manual).
const { spawn } = require('child_process');
const fs = require('fs');
const path = require('path');
const exe = path.join(__dirname, '..', 'release', 'Agent-Hub-Setup.exe');
if (!fs.existsSync(exe)) {
  console.error('Instalador não encontrado em', exe);
  process.exit(1);
}
spawn(exe, [], { detached: true, stdio: 'ignore' }).unref();
console.log('Instalador aberto. O Agent Hub vai abrir sozinho ao terminar.');
