// Runs the API server and the Vite site together; stopping one stops both.
import { spawn } from 'node:child_process';

const run = (script) => spawn('npm', ['run', script], { stdio: 'inherit', shell: process.platform === 'win32' });
const children = [run('dev:server'), run('dev:web')];
const stop = () => children.forEach((c) => c.kill('SIGTERM'));
children.forEach((c) => c.on('exit', (code) => { stop(); process.exitCode = code ?? 0; }));
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
