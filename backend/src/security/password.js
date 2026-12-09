/**
 * Hash kata sandi memakai scrypt bawaan Node (tanpa dependensi tambahan,
 * ringan untuk STB). Format tersimpan: scrypt$<salt-hex>$<hash-hex>.
 */
const crypto = require('crypto');

const KEYLEN = 32;

function hashPassword(plain) {
  if (typeof plain !== 'string' || plain.length === 0) {
    throw new Error('Kata sandi kosong tidak bisa di-hash.');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(plain, salt, KEYLEN).toString('hex');
  return `scrypt$${salt}$${hash}`;
}

function verifyPassword(plain, stored) {
  if (typeof plain !== 'string' || plain.length === 0) return false;
  if (typeof stored !== 'string' || !stored.startsWith('scrypt$')) return false;
  const [, salt, hashHex] = stored.split('$');
  if (!salt || !hashHex) return false;
  const expected = Buffer.from(hashHex, 'hex');
  const actual = crypto.scryptSync(plain, salt, expected.length);
  return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
}

/** Hash satu arah untuk API key (disimpan, dibandingkan; key aslinya tidak disimpan). */
function hashApiKey(key) {
  return crypto.createHash('sha256').update(String(key)).digest('hex');
}

module.exports = { hashPassword, verifyPassword, hashApiKey };
