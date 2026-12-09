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

if [ -z "$(ambil ADMIN_PASSWORD)" ]; then
  simpan ADMIN_PASSWORD "$(head -c 12 /dev/urandom | od -An -tx1 | tr -d ' \n')"
  echo "[i] ADMIN_PASSWORD acak dibuat (lihat di .env, berikan hanya ke dosen/asisten)"
fi

if [ -z "$(ambil PARTNER_API_KEYS)" ] && [ -z "$(ambil API_KEY)" ]; then
  KEY1="sgp_$(head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \n')"
  KEY2="sgp_$(head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \n')"
  KEY3="sgp_$(head -c 16 /dev/urandom | od -An -tx1 | tr -d ' \n')"
  simpan PARTNER_API_KEYS "matchabaobei:$KEY1,ciciclaypot:$KEY2,dosen:$KEY3"
  echo "[i] PARTNER_API_KEYS dibuat (satu key per kelompok). Kirim key ke tiap kelompok lewat jalur pribadi."
fi
tanya MATCHA_API_KEY "API key dari kelompok matchabaobei, Enter untuk lewati" tidak

# Tunnel: kalau cloudflared sudah jalan langsung di STB (systemctl), container tunnel tidak perlu.
PROFIL=""
if pgrep -x cloudflared >/dev/null 2>&1 && ! docker ps --format '{{.Names}}' | grep -q '^sigap-cloudflare-tunnel$'; then
  echo "[i] cloudflared sudah jalan di STB, container tunnel dilewati."
else
  tanya TUNNEL_TOKEN "token Cloudflare Tunnel (diawali eyJ), Enter kalau tunnel diurus di luar Docker" tidak
  case "$(ambil TUNNEL_TOKEN)" in
    '') echo "[!] Tanpa TUNNEL_TOKEN: container tunnel tidak dijalankan" ;;
    eyJ*) PROFIL="--profile tunnel"
          echo "    Route di Cloudflare harus mengarah ke http://gateway:80" ;;
    *) echo "[x] TUNNEL_TOKEN tidak diawali eyJ, sepertinya salah salin. Perbaiki di .env"; exit 1 ;;
  esac
fi

[ -f webapp/index.html ] || { echo "[x] webapp/index.html tidak ada, jalankan git pull"; exit 1; }

PORT_GW="$(ambil GATEWAY_PORT)"; PORT_GW="${PORT_GW:-80}"
if ss -ltn 2>/dev/null | grep -qE "[:.]$PORT_GW\s" && ! docker ps --format '{{.Names}}' | grep -q '^sigap-gateway$'; then
  echo "[x] Port $PORT_GW di STB sudah dipakai program lain (cek: sudo ss -ltnp | grep :$PORT_GW)."
  echo "    Hentikan program itu dulu, karena route Cloudflare /api mengarah ke localhost:$PORT_GW."
  exit 1
fi

# shellcheck disable=SC2086
docker compose $PROFIL up -d --build
echo
docker compose ps
echo
if [ -n "$PROFIL" ]; then
  echo "[i] Menunggu tunnel tersambung..."
  sleep 8
  docker compose $PROFIL logs tunnel --tail=15
  echo
fi
curl -fsS "http://localhost:$PORT_GW/api/health" && echo && echo "[ok] gateway + core-service jalan" \
  || echo "[x] health check gagal, cek: docker compose logs core-service"
