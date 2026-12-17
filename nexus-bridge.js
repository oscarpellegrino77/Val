#!/usr/bin/env node
// Nexus Bridge - corre en tu PC/laptop. Instalar: npm init -y && npm i ws ssh2 ; ejecutar: node nexus-bridge.js [token]
let WebSocketServer, Client;
try { WebSocketServer = require('ws').WebSocketServer; Client = require('ssh2').Client; } catch (e) { console.error('Faltan dependencias. Ejecutá: npm init -y && npm i ws ssh2'); process.exit(1); }
const http = require('http'), crypto = require('crypto'), { spawn } = require('child_process');
const token = process.argv[2] || crypto.randomBytes(9).toString('base64url');
const PORT = process.env.PORT || 8787;
const srv = http.createServer((q, r) => { r.writeHead(200); r.end('Nexus bridge ok'); });
const wss = new WebSocketServer({ server: srv });
function run(d) {
  const to = (d.timeout || 60) * 1000, cmd = d.cmd;
  if (d.target.mode === 'local') return new Promise(res => {
    let out = '', err = ''; const p = spawn(process.env.SHELL || '/bin/sh', ['-c', cmd]);
    p.stdout.on('data', x => out += x); p.stderr.on('data', x => err += x);
    const t = setTimeout(() => p.kill('SIGKILL'), to);
    p.on('close', c => { clearTimeout(t); res({ stdout: out.slice(-200000), stderr: err.slice(-50000), code: c }); });
  });
  return new Promise((res, rej) => {
    const c = new Client();
    c.on('ready', () => c.exec(cmd, (e, st) => {
      if (e) { c.end(); return rej(e); }
      let out = '', err = ''; const t = setTimeout(() => c.end(), to);
      st.on('data', x => out += x); st.stderr.on('data', x => err += x);
      st.on('close', code => { clearTimeout(t); c.end(); res({ stdout: out.slice(-200000), stderr: err.slice(-50000), code }); });
    })).on('error', rej).connect({
      host: d.target.host, port: d.target.port, username: d.target.user,
      password: d.target.auth.password || undefined,
      privateKey: d.target.auth.privateKey ? Buffer.from(d.target.auth.privateKey.replace(/\\n/g, '\n')) : undefined,
      readyTimeout: 20000
    });
  });
}
wss.on('connection', ws => {
  let ok = false;
  ws.on('message', m => {
    let d; try { d = JSON.parse(m); } catch { return; }
    if (d.type === 'auth') { if (d.token === token) { ok = true; ws.send(JSON.stringify({ type: 'ready' })); } else { ws.send(JSON.stringify({ type: 'error', message: 'Token inválido' })); ws.close(); } return; }
    if (!ok) return;
    if (d.type === 'exec') run(d).then(r => ws.send(JSON.stringify({ type: 'result', id: d.id, ...r }))).catch(e => ws.send(JSON.stringify({ type: 'error', id: d.id, message: e.message })));
  });
});
srv.listen(PORT, '0.0.0.0', () => console.log('\nNexus bridge escuchando en ws://<IP-de-esta-maquina>:' + PORT + '\nToken: ' + token + '\n'));