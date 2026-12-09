'use strict';
/**
 * Server lokal (node:http) yang memakai handler yang sama dengan fungsi Vercel di api/.
 * Jalankan: node server.js   (PORT default 4000)
 */

// Loader .env opsional tanpa dependensi (Node >= 20.12 / 21.7). Variabel yang sudah ada tidak ditimpa.
try {
  if (typeof process.loadEnvFile === 'function') process.loadEnvFile(require('path').join(__dirname, '.env'));
} catch {
  /* .env tidak ada -> pakai process.env apa adanya */
}

const http = require('http');
const { sendJson, setCors } = require('./lib/respond');

const routes = {
  '/api/health': require('./api/health'),
  '/api/siaga-acara': require('./api/siaga-acara'),
  '/api/jelajah-sehat': require('./api/jelajah-sehat'),
  '/api/log': require('./api/log'),
};

const server = http.createServer((req, res) => {
  const path = new URL(req.url || '/', 'http://localhost').pathname.replace(/\/+$/, '') || '/';
  if (path === '/') {
    return sendJson(res, 200, {
      layanan: 'sigap-integration-service',
      pesan: 'Layanan integrasi SIGAP. Endpoint tersedia:',
      endpoint: Object.keys(routes),
    });
  }
  const h = routes[path];
  if (!h) {
    setCors(res);
    return sendJson(res, 404, { berhasil: false, pesan: `Endpoint ${path} tidak ditemukan.`, endpoint: Object.keys(routes) });
  }
  return h(req, res);
});

const PORT = Number(process.env.PORT) || 4000;
server.listen(PORT, () => {
  console.log(`Layanan integrasi SIGAP berjalan di http://localhost:${PORT}`);
});

module.exports = server;
