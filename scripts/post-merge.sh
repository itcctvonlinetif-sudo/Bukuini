#!/bin/bash
set -e

echo "=== Post-merge setup ==="

echo "[1/3] Installing dependencies..."
pnpm install --frozen-lockfile

echo "[2/3] Pushing database schema..."
pnpm --filter db push

echo "[3/3] Done! App is ready."
echo "If the workflow is not running, start it manually via the Run button."
