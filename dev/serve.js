const http = require('http');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const sample = path.resolve(process.argv[2] || path.join(root, '..'));
const types = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

function snapshot(dir, rel, depth, out) {
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    const r = rel ? rel + '/' + d.name : d.name;
    const abs = path.join(dir, d.name);
    if (d.isDirectory()) {
      out[r] = { dir: true };
      if (depth > 0 && d.name !== '.git' && d.name !== 'node_modules') snapshot(abs, r, depth - 1, out);
    } else {
      const st = fs.statSync(abs);
      out[r] = { size: st.size };
      if (/^readme/i.test(d.name) && st.size < 200000) out[r].text = fs.readFileSync(abs, 'utf8');
    }
  }
  return out;
}

http
  .createServer((req, res) => {
    const url = req.url.split('?')[0];
    if (url === '/snapshot.json') {
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ name: path.basename(sample), files: snapshot(sample, '', 2, {}) }));
      return;
    }
    const rel = url === '/' ? 'dev/harness.html' : url.replace(/^\/+/, '');
    const file = path.join(root, rel);
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end('not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': (types[path.extname(file)] || 'text/plain') + '; charset=utf-8' });
    fs.createReadStream(file).pipe(res);
  })
  .listen(5178, '127.0.0.1', () => console.log('http://localhost:5178'));
