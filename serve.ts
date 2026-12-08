// Local pitch-side server: serves the game folder on port 8080
// so the Tiny Cup can be played and photographed in a browser.

import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptFolder = dirname(fileURLToPath(import.meta.url));
const gameFolder = join(scriptFolder, 'game');
const listenPort = 8080;

const mimeByExtension = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

function safeGamePath(requestUrl) {
  const rawPath = decodeURIComponent((requestUrl || '/').split('?')[0]);
  const wanted = rawPath === '/' ? '/index.html' : rawPath;
  const cleaned = normalize(wanted).replace(/^(\.\.[/\\])+/, '');
  return join(gameFolder, cleaned);
}
const pitchServer = createServer(async (request, response) => {
  try {
    const filePath = safeGamePath(request.url);
    const body = await readFile(filePath);
    response.writeHead(200, { 'content-type': mimeByExtension[extname(filePath)] || 'application/octet-stream' });
    response.end(body);
  } catch {
    response.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' });
    response.end('That corner of the pitch is empty.');
  }
});

pitchServer.listen(listenPort, () => {
  console.log(`Tiny Cup is under the floodlights at http://localhost:${listenPort}/`);
});
