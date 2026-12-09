/**
 * PesananService — pesanan obat untuk diambil sendiri.
 * Sumber kebenaran ada di server (POST/GET/PATCH /api/pesanan); daftar di sini adalah
 * salinan terakhir yang disinkronkan supaya layar tetap bisa tampil saat offline.
 */
import { ApiService } from '../../../services/ApiService';
import { eventBus } from '../../../shared/EventBus';

class PesananService {
  constructor() {
    this.pesananList = [];
  }

  gantiSemua(list) {
    this.pesananList = Array.isArray(list) ? list : [];
  }

  async buatPesanan({ faskesId, obatId, jumlah, catatan }) {
    const res = await ApiService.buatPesanan({ faskesId, obatId, jumlah, catatan });
    this.pesananList.unshift(res.data);
    eventBus.publish('PesananBaru', res.data);
    return res.data;
  }

  async updateStatusPesanan(orderId, statusBaru) {
    const res = await ApiService.ubahStatusPesanan(orderId, statusBaru);
    this.pesananList = this.pesananList.map((p) => (p.id === orderId ? res.data : p));
    eventBus.publish('StatusPesananBerubah', res.data);
    return res.data;
  }

  getPesananByFaskes(faskesId) {
    return this.pesananList.filter((p) => p.faskesId === faskesId);
  }

  getPesananByPembeli(pembeliId) {
    return this.pesananList.filter((p) => p.pembeliId === pembeliId);
  }
}

export const pesananService = new PesananService();
export default pesananService;
