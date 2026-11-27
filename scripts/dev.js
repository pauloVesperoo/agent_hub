// Modo desenvolvimento: recompila sozinho e o app se atualiza a cada mudança no código.
const { spawn, spawnSync } = require('child_process');
const path = require('path');

const root = path.join(__dirname, '..');
const sh = { cwd: root, shell: true, stdio: 'inherit' };

console.log('[dev] compilando pela primeira vez...');
const first = spawnSync('npm run build', sh);
if (first.status !== 0) process.exit(first.status ?? 1);

const children = [
  spawn('npx tsc -p tsconfig.main.json --watch --preserveWatchOutput', sh),
  spawn('npx vite build --watch', sh),
  spawn('npx electron .', { ...sh, env: { ...process.env, AGENT_HUB_DEV: '1' } }),
];

let closing = false;
function stopAll() {
  if (closing) return;
  closing = true;
  for (const c of children) {
    if (process.platform === 'win32') spawn('taskkill', ['/pid', String(c.pid), '/T', '/F'], { stdio: 'ignore' });
    else c.kill('SIGTERM');
  }
}
// fechar o app encerra o modo dev
children[2].on('exit', () => {
  stopAll();
  process.exit(0);
});
process.on('SIGINT', () => {
  stopAll();
  process.exit(0);
});
