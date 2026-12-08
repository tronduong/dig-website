import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { pathToFileURL } from 'node:url';

const PORT = Number(process.env.UPLOAD_TEST_PORT ?? 4399);
const ORIGIN = `http://127.0.0.1:${PORT}`;
const STATIC = join(process.cwd(), '.vercel', 'output', 'static');
const FUNCTION = join(process.cwd(), '.vercel', 'output', 'functions', '_render.func', '.vercel', 'output', 'server', 'entry.mjs');

if (!existsSync(join(STATIC, 'about', 'index.html'))) {
  console.error('Build the site first (npm run build): no .vercel/output/static/about/index.html');
  process.exit(1);
}

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.xml': 'application/xml',
  '.txt': 'text/plain',
};

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', ORIGIN);
  try {
    if (req.method === 'GET' || req.method === 'HEAD') {
      let path = normalize(join(STATIC, decodeURIComponent(url.pathname)));
      if (!path.startsWith(STATIC)) throw new Error('outside');
      if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html');
      if (!existsSync(path) && existsSync(`${path}.html`)) path = `${path}.html`;
      if (existsSync(path) && statSync(path).isFile()) {
        res.writeHead(200, { 'content-type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(readFileSync(path));
        return;
      }
      const { default: entry } = await import(pathToFileURL(FUNCTION).href);
      const answer: Response = await entry.fetch(new Request(url, { method: req.method, headers: req.headers as Record<string, string> }));
      res.writeHead(answer.status, Object.fromEntries(answer.headers)).end(Buffer.from(await answer.arrayBuffer()));
      return;
    }
    res.writeHead(404).end();
  } catch (err) {
    console.error(err);
    res.writeHead(500).end();
  }
}).listen(PORT, '127.0.0.1', () => console.log(`test server on ${ORIGIN}`));
