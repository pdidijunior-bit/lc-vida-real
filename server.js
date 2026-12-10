import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { VehicleSecurityStore } from './src/server/VehicleSecurityStore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const store = new VehicleSecurityStore();

app.use(express.json({ limit: '64kb' }));
app.use('/src', express.static(path.join(__dirname, 'src')));
app.use('/src', (_req, res) => {
  res.status(404).type('text/plain').send('Module or asset not found');
});

app.get('/metadata.json', (_req, res) => {
  res.sendFile(path.join(__dirname, 'metadata.json'));
});

app.get('/api/health', (_req, res) => {
  res.json({ ok: true, app: 'luanda-capital', engine: 'lc-engine-webgl1' });
});

app.get('/api/state', (req, res) => {
  const playerId = typeof req.query.playerId === 'string' ? req.query.playerId : 'player_kairo_01';
  const vehicleId = typeof req.query.vehicleId === 'string' ? req.query.vehicleId : 'lc200_vxr_01';
  const snap = store.getSnapshot(playerId, vehicleId);
  return res.status(snap.status ?? 200).json(snap);
});

app.post('/api/vehicle/lock-toggle', (req, res) => {
  const result = store.toggleVehicleLock(req.body ?? {});
  if (result.ok) {
    result.snapshot = store.getSnapshot(req.body?.playerId ?? 'player_kairo_01', req.body?.vehicleId ?? 'lc200_vxr_01');
  }
  return res.status(result.status ?? 200).json(result);
});

app.post('/api/vehicle/ignition-check', (req, res) => {
  const result = store.verifyIgnition(req.body ?? {});
  return res.status(result.status ?? 200).json(result);
});

app.post('/api/inventory/transfer', (req, res) => {
  const result = store.transferItem(req.body ?? {});
  return res.status(result.status ?? 200).json(result);
});

app.post('/api/inventory/pocket-lock', (req, res) => {
  const result = store.togglePocketLock(req.body ?? {});
  if (result.ok) {
    result.snapshot = store.getSnapshot(req.body?.playerId ?? 'player_kairo_01', 'lc200_vxr_01');
  }
  return res.status(result.status ?? 200).json(result);
});

app.post('/api/inventory/use', (req, res) => {
  const result = store.useItem(req.body ?? {});
  return res.status(result.status ?? 200).json(result);
});

app.post('/api/inventory/split', (req, res) => {
  const result = store.splitItem(req.body ?? {});
  return res.status(result.status ?? 200).json(result);
});

app.post('/api/inventory/delete', (req, res) => {
  const result = store.deleteItem(req.body ?? {});
  return res.status(result.status ?? 200).json(result);
});

app.post('/api/inventory/reorder', (req, res) => {
  const result = store.reorderItem(req.body ?? {});
  return res.status(result.status ?? 200).json(result);
});

app.post('/api/store/purchase', (req, res) => {
  const result = store.purchaseItem(req.body ?? {});
  return res.status(result.status ?? 200).json(result);
});

app.post('/api/property/lock-toggle', (req, res) => {
  const result = store.togglePropertyLock(req.body ?? {});
  return res.status(result.status ?? 200).json(result);
});

app.post('/api/property/customization', (req, res) => {
  const result = store.updatePropertyCustomization(req.body ?? {});
  return res.status(result.status ?? 200).json(result);
});

app.post('/api/property/permissions', (req, res) => {
  const result = store.updatePropertyPermissions(req.body ?? {});
  return res.status(result.status ?? 200).json(result);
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
