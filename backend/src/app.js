/**
 * Aplikasi Express SIGAP (tanpa listen) supaya bisa dipakai server.js dan test.
 */
const express = require('express');
const cors = require('cors');
const path = require('path');
const { muatKeyDariEnv } = require('./middleware/auth');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1); // di belakang Nginx + Cloudflare Tunnel

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-API-Key'],
}));
app.use(express.json({ limit: '100kb' }));

// Log satu baris per request (dibaca dengan `docker compose logs core-service`)
app.use((req, res, next) => {
  const mulai = Date.now();
  res.on('finish', () => {
    if (process.env.NODE_ENV !== 'test') {
      console.log(`[${new Date().toISOString()}] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - mulai}ms)`);
    }
  });
  next();
});

// Swagger UI dari kontrak OpenAPI
try {
  const swaggerUi = require('swagger-ui-express');
  const YAML = require('yamljs');
  const dokumen = YAML.load(path.join(__dirname, '../openapi.yaml'));
  app.use(['/api/docs', '/docs'], swaggerUi.serve, swaggerUi.setup(dokumen));
} catch (err) {
  console.warn('Swagger UI tidak dapat dimuat:', err.message);
}

muatKeyDariEnv();

const routers = [require('./routes/domain.routes'), require('./routes/akun.routes'), require('./routes/pesanan.routes'), require('./routes/mitra-kelompok.routes')];
// /api untuk aplikasi, /api/v1 alamat resmi yang didaftarkan di API Registry untuk kelompok lain
for (const r of routers) app.use(['/api/v1', '/api'], r);

app.get('/', (req, res) => res.json({ service: 'SIGAP core-service', status: 'online', docs: '/api/docs', health: '/api/health' }));

app.use((req, res) => {
  res.status(404).json({ success: false, code: 'TIDAK_DITEMUKAN', message: `Endpoint ${req.method} ${req.originalUrl} tidak ada.` });
});

// Body JSON rusak -> 400, selain itu 500 tanpa membocorkan detail di produksi
app.use((err, req, res, next) => {
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ success: false, code: 'JSON_TIDAK_VALID', message: 'Body request bukan JSON yang valid.' });
  }
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ success: false, code: 'TERLALU_BESAR', message: 'Body request terlalu besar (maks 100 KB).' });
  }
  console.error('[SIGAP ERROR]', err);
  res.status(500).json({
    success: false,
    code: 'KESALAHAN_SERVER',
    message: 'Terjadi kesalahan pada layanan SIGAP.',
    ...(process.env.NODE_ENV === 'production' ? {} : { detail: err.message }),
  });
});

module.exports = app;
