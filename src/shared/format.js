// Format angka & tanggal supaya enak dibaca.
export const rupiah = (n) => `Rp${Number(n || 0).toLocaleString('id-ID')}`;

const HARGA = { obat_1: 18000, obat_3: 8000 };
export const hargaObat = (obatId) => HARGA[obatId] || 15000;

export const tanggal = (iso) => {
  const d = new Date(iso);
  return Number.isNaN(d.getTime())
    ? iso
    : d.toLocaleDateString('id-ID', { weekday: 'short', day: 'numeric', month: 'long' });
};

export const jarak = (km) => (km < 1 ? `${Math.round(km * 1000)} m` : `${String(km).replace('.', ',')} km`);

export const namaDepan = (nama = '') => nama.split(' ')[0];
