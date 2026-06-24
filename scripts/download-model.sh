#!/usr/bin/env bash
set -euo pipefail

MODEL_URL="https://sudachi.s3-ap-northeast-1.amazonaws.com/chive/chive-1.3-mc90.tar.gz"
DATA_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/data"
ARCHIVE="$DATA_DIR/chive-1.3-mc90.tar.gz"

mkdir -p "$DATA_DIR"

if [ -f "$ARCHIVE" ]; then
  echo "Archive already downloaded: $ARCHIVE"
else
  echo "Downloading chiVe v1.3 mc90 (~570MB)..."
  curl -L -o "$ARCHIVE" "$MODEL_URL"
fi

echo "Extracting..."
tar -xzf "$ARCHIVE" -C "$DATA_DIR"

echo "Done. Contents of $DATA_DIR:"
ls -lh "$DATA_DIR"
