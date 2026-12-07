#!/usr/bin/env bash
# Menyiapkan .env lalu menjalankan semua container SIGAP di STB.
# Pakai: ./stb-up.sh   (dari folder root repo)
set -euo pipefail
cd "$(dirname "$0")"

if [ ! -f .env ]; then
  cp .env.example .env
  echo "[i] .env belum ada, dibuat dari .env.example"
fi

ambil() { grep -E "^$1=" .env | tail -n1 | cut -d= -f2- || true; }

simpan() {
  local key="$1" val="$2" tmp
  tmp="$(mktemp)"
  if grep -qE "^$key=" .env; then
    awk -v k="$key" -v v="$val" 'BEGIN{FS=OFS="="} $1==k{print k"="v; next} {print}' .env > "$tmp"
    cat "$tmp" > .env
  else
    printf '%s=%s\n' "$key" "$val" >> .env
  fi
  rm -f "$tmp"
}

# Kunci dari template yang belum ada di .env lama ditambahkan dengan nilai bawaannya.
while IFS= read -r baris; do
  case "$baris" in ''|'#'*) continue ;; esac
  key="${baris%%=*}"
  grep -qE "^$key=" .env || { printf '%s\n' "$baris" >> .env; echo "[i] $key ditambahkan ke .env"; }
done < .env.example

if [ -z "$(ambil JWT_SECRET)" ]; then
  simpan JWT_SECRET "$(head -c 32 /dev/urandom | od -An -tx1 | tr -d ' \n')"
  echo "[i] JWT_SECRET acak dibuat"
fi

tanya() {
  local key="$1" ket="$2" wajib="$3" val
  [ -n "$(ambil "$key")" ] && return 0
  if [ ! -t 0 ]; then
    [ "$wajib" = ya ] && { echo "[x] $key kosong di .env ($ket)"; exit 1; }
    return 0
  fi
  while :; do
    read -r -p "$key ($ket): " val
    if [ -n "$val" ]; then simpan "$key" "$val"; return 0; fi
    [ "$wajib" = ya ] || { echo "[!] $key dilewati"; return 0; }
    echo "    wajib diisi"
  done
}

tanya TUNNEL_TOKEN   "token Cloudflare Tunnel, diawali eyJ" ya
tanya API_KEY        "API key SIGAP untuk kelompok lain" ya
tanya MATCHA_API_KEY "API key dari kelompok matchabaobei, Enter untuk lewati" tidak

case "$(ambil TUNNEL_TOKEN)" in
  eyJ*) ;;
  *) echo "[x] TUNNEL_TOKEN tidak diawali eyJ, sepertinya salah salin. Perbaiki di .env"; exit 1 ;;
esac

[ -f webapp/index.html ] || { echo "[x] webapp/index.html tidak ada, jalankan git pull"; exit 1; }

docker compose up -d --build
echo
docker compose ps
echo
echo "[i] Menunggu tunnel tersambung..."
sleep 8
docker compose logs tunnel --tail=15
echo
curl -fsS http://localhost:8080/api/health && echo && echo "[ok] gateway + core-service jalan" \
  || echo "[x] health check gagal, cek: docker compose logs core-service"
