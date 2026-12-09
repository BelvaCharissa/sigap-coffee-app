'use strict';
/** GET /api/log — 50 catatan pemanggilan upstream terakhir (in-memory, per instance). */
const { handler } = require('../lib/respond');
const { getLogs } = require('../lib/http');

module.exports = handler(async () => {
  const items = getLogs();
  return {
    berhasil: true,
    waktu: new Date().toISOString(),
    catatan:
      'Log disimpan di memori instance (maks 50). Di Vercel, tiap instance punya log sendiri dan hilang saat cold start; bukti permanen ada di Vercel Runtime Logs (baris JSON "panggilan-upstream").',
    jumlah: items.length,
    items,
  };
});
