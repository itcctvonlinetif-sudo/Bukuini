#!/bin/bash
# ============================================================
# Bukuini — Local Ubuntu Setup Script
# Jalankan sekali setelah clone dari git:
#   chmod +x setup-local.sh && ./setup-local.sh
# ============================================================

set -e

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

log_info()    { echo -e "${BLUE}[INFO]${NC} $1"; }
log_success() { echo -e "${GREEN}[OK]${NC} $1"; }
log_warn()    { echo -e "${YELLOW}[WARN]${NC} $1"; }
log_error()   { echo -e "${RED}[ERROR]${NC} $1"; exit 1; }

echo ""
echo "=============================================="
echo "  Bukuini — Local Setup"
echo "=============================================="
echo ""

# ----------------------------------------------------------
# 1. Cek prerequisites
# ----------------------------------------------------------
log_info "Memeriksa prerequisites..."

if ! command -v node &> /dev/null; then
  log_error "Node.js tidak ditemukan. Install Node.js 20+: https://nodejs.org"
fi
NODE_VERSION=$(node -v | sed 's/v//' | cut -d. -f1)
if [ "$NODE_VERSION" -lt 20 ]; then
  log_error "Node.js versi $NODE_VERSION ditemukan, minimal v20 diperlukan."
fi
log_success "Node.js $(node -v)"

if ! command -v pnpm &> /dev/null; then
  log_warn "pnpm tidak ditemukan. Menginstall pnpm..."
  npm install -g pnpm
fi
log_success "pnpm $(pnpm -v)"

if ! command -v psql &> /dev/null; then
  log_error "PostgreSQL client (psql) tidak ditemukan.\nInstall: sudo apt-get install postgresql postgresql-client"
fi
log_success "PostgreSQL client tersedia"

# ----------------------------------------------------------
# 2. Cek file .env
# ----------------------------------------------------------
log_info "Memeriksa file .env..."

if [ ! -f ".env" ]; then
  if [ -f ".env.example" ]; then
    cp .env.example .env
    log_warn "File .env belum ada — disalin dari .env.example"
    echo ""
    echo -e "${YELLOW}  PENTING: Edit file .env sebelum melanjutkan!${NC}"
    echo "  1. Set DATABASE_URL dengan koneksi PostgreSQL Anda"
    echo "  2. Set CLERK_SECRET_KEY dari https://clerk.com → Dashboard → API Keys"
    echo "  3. Set CLERK_PUBLISHABLE_KEY dari https://clerk.com → Dashboard → API Keys"
    echo "  4. Set VITE_CLERK_PUBLISHABLE_KEY (sama dengan CLERK_PUBLISHABLE_KEY)"
    echo ""
    read -p "  Sudah mengisi .env? Tekan Enter untuk lanjut, atau Ctrl+C untuk batal. " _
  else
    log_error "File .env dan .env.example tidak ditemukan."
  fi
fi

source .env

MISSING_VARS=()
[ -z "$DATABASE_URL" ]              && MISSING_VARS+=("DATABASE_URL")
[ -z "$CLERK_SECRET_KEY" ]          && MISSING_VARS+=("CLERK_SECRET_KEY")
[ -z "$CLERK_PUBLISHABLE_KEY" ]     && MISSING_VARS+=("CLERK_PUBLISHABLE_KEY")
[ -z "$VITE_CLERK_PUBLISHABLE_KEY" ] && MISSING_VARS+=("VITE_CLERK_PUBLISHABLE_KEY")

if [ ${#MISSING_VARS[@]} -ne 0 ]; then
  log_error "Variable berikut belum diisi di .env:\n  ${MISSING_VARS[*]}\n\nEdit file .env lalu jalankan ulang script ini."
fi
log_success "Semua environment variables tersedia"

# ----------------------------------------------------------
# 3. Test koneksi database
# ----------------------------------------------------------
log_info "Mengecek koneksi database..."

if ! psql "$DATABASE_URL" -c "SELECT 1;" &> /dev/null; then
  echo ""
  log_error "Tidak bisa konek ke database: $DATABASE_URL\n\nPastikan:\n  - PostgreSQL sudah berjalan (sudo systemctl start postgresql)\n  - DATABASE_URL sudah benar di file .env\n  - Database '$(echo $DATABASE_URL | sed 's/.*\///')' sudah dibuat:\n      sudo -u postgres createdb bukuini"
fi
log_success "Koneksi database berhasil"

# ----------------------------------------------------------
# 4. Install dependencies
# ----------------------------------------------------------
log_info "Menginstall dependencies (pnpm install)..."
pnpm install --frozen-lockfile
log_success "Dependencies terinstall"

# ----------------------------------------------------------
# 5. Push schema database (buat semua tabel)
# ----------------------------------------------------------
log_info "Membuat tabel database (drizzle push)..."
pnpm --filter db push
log_success "Schema database berhasil di-push"

# ----------------------------------------------------------
# 6. Build API server
# ----------------------------------------------------------
log_info "Build API server..."
pnpm --filter @workspace/api-server run build
log_success "API server berhasil di-build"

# ----------------------------------------------------------
# 7. Selesai — tampilkan cara menjalankan
# ----------------------------------------------------------
echo ""
echo "=============================================="
echo -e "${GREEN}  Setup selesai!${NC}"
echo "=============================================="
echo ""
echo "  Cara menjalankan aplikasi:"
echo ""
echo "  Terminal 1 — API Server:"
echo "    PORT=\${API_PORT:-8080} node --enable-source-maps artifacts/api-server/dist/index.mjs"
echo ""
echo "  Terminal 2 — Frontend (development):"
echo "    PORT=\${FRONTEND_PORT:-3000} BASE_PATH=\${BASE_PATH:-/} pnpm --filter @workspace/bukuini run dev"
echo ""
echo "  Atau gunakan PM2 untuk production:"
echo "    npm install -g pm2"
echo "    pm2 start ecosystem.config.cjs"
echo ""
