import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';

app.use('/src', express.static(path.join(__dirname, 'src')));

app.get('/metadata.json', (_req, res) => {
  res.sendFile(path.join(__dirname, 'metadata.json'));
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, app: 'luanda-capital', engine: 'lc-engine-webgl1' });
});

app.get('/', (_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.use((_req, res) => {
  res.sendFile(path.join(__dirname, 'index.html'));
});

app.listen(PORT, HOST, () => {
  console.log(`Luanda Capital unified server running at http://${HOST}:${PORT}`);
});
