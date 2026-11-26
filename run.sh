#!/usr/bin/env bash
# Starts the API on :8000 and the web app on :3000. Ctrl+C stops both.
set -e
root="$(cd "$(dirname "$0")" && pwd)"

(cd "$root/backend" && uv sync -q && uv run uvicorn app.main:app --port 8000 --reload) &
api=$!
trap 'kill $api 2>/dev/null' EXIT

cd "$root/frontend"
[ -d node_modules ] || npm install
npm run dev
