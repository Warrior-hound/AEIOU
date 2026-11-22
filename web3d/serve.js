// Tiny static server for AEIOU 3D (no dependencies): node serve.js [port]
//   http://localhost:8010/          this PC (the normal show)
//   https://<PC-LAN-IP>:8443/       the Meta Quest browser (WebXR needs a secure page; self-signed certificate,
//                                    created once in certs/ with openssl - accept the warning on the headset)
//   /relay                          websocket: the PC page streams its music analysis to the headset page
const http = require('http'), https = require('https'), fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const { execFileSync } = require('child_process');
const root = __dirname, port = parseInt(process.argv[2] || '8010', 10), sport = parseInt(process.env.AEIOU_HTTPS_PORT || '8443', 10);
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.css': 'text/css', '.png': 'image/png' };

function handler(req, res) {
  if (req.method === 'POST' && req.url === '/log') {            // headset diagnostics -> this window
    let b = ''; req.on('data', (d) => { if (b.length < 8000) b += d; });
    req.on('end', () => { const line = '[headset ' + new Date().toLocaleTimeString() + '] ' + b; console.log(line); fs.appendFile(path.join(root, 'headset.log'), line + String.fromCharCode(10), () => {}); res.writeHead(204); res.end(); });   // also kept in headset.log
    return;
  }
  let p; try { p = decodeURIComponent(req.url.split('?')[0]); } catch (e) { res.writeHead(400); return res.end(); }
  if (p.endsWith('/')) p += 'index.html';
  const f = path.normalize(path.join(root, p));
  if (!f.startsWith(root) || f.startsWith(path.join(root, 'certs'))) { res.writeHead(403); return res.end(); }
  fs.readFile(f, (err, data) => {
    if (err) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' }); res.end(data);
  });
}

// ---------------------------------------------------------------------------------------------- /relay websocket
const clients = new Set();
// never die on one bad request / socket: log it (with the time) and keep serving - the show and the headset depend on this
const logErr = (what, e) => { const line = new Date().toLocaleTimeString() + ' ' + what + ': ' + ((e && e.stack) || e); console.error(line); try { fs.appendFileSync(path.join(root, 'server.err.log'), line + String.fromCharCode(10)); } catch (x) {} };
process.on('uncaughtException', (e) => logErr('uncaught', e));
process.on('unhandledRejection', (e) => logErr('unhandled', e));
function wsFrame(str) {
  const b = Buffer.from(str), n = b.length;
  const h = n < 126 ? Buffer.from([0x81, n]) : n < 65536 ? Buffer.from([0x81, 126, n >> 8, n & 255]) : (() => { const x = Buffer.alloc(10); x[0] = 0x81; x[1] = 127; x.writeBigUInt64BE(BigInt(n), 2); return x; })();
  return Buffer.concat([h, b]);
}
function onUpgrade(req, sock) {
  if (req.url.split('?')[0] !== '/relay' || !req.headers['sec-websocket-key']) { sock.destroy(); return; }
  const acc = crypto.createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64');
  sock.write('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + acc + '\r\n\r\n');
  sock.setNoDelay(true);
  const me = { sock }; clients.add(me);
  let buf = Buffer.alloc(0);
  sock.on('data', (d) => {
    buf = Buffer.concat([buf, d]);
    for (;;) {
      if (buf.length < 2) return;
      const op = buf[0] & 15, masked = buf[1] & 128; let n = buf[1] & 127, o = 2;
      if (n === 126) { if (buf.length < 4) return; n = buf.readUInt16BE(2); o = 4; } else if (n === 127) { if (buf.length < 10) return; n = Number(buf.readBigUInt64BE(2)); o = 10; }
      const mo = o; if (masked) o += 4;
      if (buf.length < o + n) return;
      const pay = buf.subarray(o, o + n);
      if (masked) for (let i = 0; i < n; i++) pay[i] ^= buf[mo + (i & 3)];
      buf = buf.subarray(o + n);
      if (op === 8) { sock.end(); return; }
      if (op === 9) { sock.write(Buffer.concat([Buffer.from([0x8a, pay.length]), pay])); continue; }
      if (op === 1) { const fr = wsFrame(pay.toString()); for (const c of clients) if (c !== me && !c.sock.destroyed) c.sock.write(fr); }   // broadcast
    }
  });
  const bye = () => clients.delete(me); sock.on('close', bye); sock.on('error', bye);
}

// ---------------------------------------------------------------------------------------------- servers
const srv = http.createServer(handler); srv.on('upgrade', onUpgrade);
srv.listen(port, '127.0.0.1', () => console.log(`AEIOU 3D: http://localhost:${port}/`));

const lanIPs = () => Object.values(os.networkInterfaces()).flat().filter((a) => a && a.family === 'IPv4' && !a.internal).map((a) => a.address);
function ensureCert() {
  const dir = path.join(root, 'certs'), key = path.join(dir, 'key.pem'), crt = path.join(dir, 'cert.pem'), ipf = path.join(dir, 'ips.txt');
  const ips = lanIPs().sort().join(',');
  if (fs.existsSync(key) && fs.existsSync(crt) && fs.existsSync(ipf) && fs.readFileSync(ipf, 'utf8') === ips) return { key, crt };
  fs.mkdirSync(dir, { recursive: true });
  const san = ['DNS:localhost', 'IP:127.0.0.1', ...lanIPs().map((ip) => 'IP:' + ip)].join(',');
  const cands = ['openssl', 'C:\\Program Files\\Git\\usr\\bin\\openssl.exe', 'C:\\Program Files\\Git\\mingw64\\bin\\openssl.exe'];
  for (const exe of cands) {
    try {
      execFileSync(exe, ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', crt, '-days', '825', '-subj', '/CN=AEIOU 3D', '-addext', 'subjectAltName=' + san], { stdio: 'ignore' });
      fs.writeFileSync(ipf, ips); return { key, crt };
    } catch (e) {}
  }
  return null;
}
const cert = ensureCert();
if (cert) {
  const ssrv = https.createServer({ key: fs.readFileSync(cert.key), cert: fs.readFileSync(cert.crt) }, handler);
  ssrv.on('upgrade', onUpgrade);
  ssrv.on('error', (e) => console.log('AEIOU 3D: https not started:', e.message));
  ssrv.listen(sport, '0.0.0.0', () => {
    for (const ip of lanIPs()) console.log(`AEIOU 3D for the Meta Quest browser: https://${ip}:${sport}/   (accept the certificate warning)`);
  });
} else console.log('AEIOU 3D: no openssl found - the headset (https) server is off; http://localhost only');
