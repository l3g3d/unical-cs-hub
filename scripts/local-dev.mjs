import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

// Strictly isolate local dev from production Supabase/Netlify
process.env.UNICAL_LOCAL_DEV = '1';
process.env.HUB_LOCAL_STORE_DIR = process.env.HUB_LOCAL_STORE_DIR || path.join(rootDir, '.local-dev-db');
process.env.HUB_SESSION_SECRET = process.env.HUB_SESSION_SECRET || 'local-dev-only-session-secret-not-for-prod-123456';
delete process.env.NETLIFY;
delete process.env.NETLIFY_BLOBS_CONTEXT;
delete process.env.SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;
delete process.env.VITE_SUPABASE_URL;
delete process.env.VITE_SUPABASE_ANON_KEY;

async function loadHandler(relPath) {
  const mod = await import(pathToFileURL(path.join(rootDir, relPath)).href);
  return mod.default || mod.handler;
}

const handlers = {
  'hub-sync': await loadHandler('netlify/functions/hub-sync.js'),
  'send-email': await loadHandler('netlify/functions/send-email.js'),
  'ai-assistant': await loadHandler('netlify/functions/ai-assistant.js'),
};

const PORT = Number(process.env.LOCAL_FN_PORT || 8889);

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
  const match = url.pathname.match(/^\/\.netlify\/functions\/([a-zA-Z0-9_-]+)/);
  if (!match) {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, error: 'Function not found' }));
    return;
  }

  const fnName = match[1];
  const handler = handlers[fnName];
  if (typeof handler !== 'function') {
    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, error: `Unknown function: ${fnName}` }));
    return;
  }

  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const bodyBuf = Buffer.concat(chunks);

  try {
    const method = (req.method || 'GET').toUpperCase();
    const webHeaders = new Headers();
    for (const [k, v] of Object.entries(req.headers)) {
      if (v === undefined) continue;
      if (Array.isArray(v)) {
        for (const item of v) webHeaders.append(k, item);
      } else {
        webHeaders.set(k, v);
      }
    }

    const request = new Request(url.toString(), {
      method,
      headers: webHeaders,
      body: method === 'GET' || method === 'HEAD' ? undefined : bodyBuf,
    });

    const response = await handler(request, {});
    if (response instanceof Response) {
      const outHeaders = {};
      response.headers.forEach((value, key) => {
        outHeaders[key] = value;
      });
      const buf = Buffer.from(await response.arrayBuffer());
      res.writeHead(response.status, outHeaders);
      res.end(buf);
      return;
    }

    // Fallback if a function ever returns a v1 object
    const statusCode = response?.statusCode || 200;
    const headers = { ...(response?.headers || {}) };
    res.writeHead(statusCode, headers);
    if (response?.isBase64Encoded && typeof response?.body === 'string') {
      res.end(Buffer.from(response.body, 'base64'));
    } else {
      res.end(response?.body ?? '');
    }
  } catch (err) {
    console.error(`[local-dev] ${fnName} error:`, err);
    res.writeHead(500, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: false, error: err?.message || 'Internal server error' }));
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`[local-dev] UNICAL CS HUB isolated functions listening on http://127.0.0.1:${PORT}`);
  console.log(`[local-dev] Loaded functions: ${Object.keys(handlers).join(', ')}`);
  console.log(`[local-dev] Isolated local DB directory: ${process.env.HUB_LOCAL_STORE_DIR}`);
});
