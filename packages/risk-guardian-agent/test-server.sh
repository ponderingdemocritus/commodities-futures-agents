#!/bin/bash

cd "$(dirname "$0")"

export PAYMENTS_RECEIVABLE_ADDRESS=0x0000000000000000000000000000000000000000
export FACILITATOR_URL=https://facilitator.lucid.app
export NETWORK=sepolia

echo "Starting Risk Guardian Agent..."
bun run start &
SERVER_PID=$!

sleep 3

echo ""
echo "=== Health Check ==="
curl -s http://localhost:3000/health

echo ""
echo ""
echo "=== Agent Info ==="
curl -s http://localhost:3000/

echo ""
echo ""
echo "Stopping server..."
kill $SERVER_PID 2>/dev/null || true
wait $SERVER_PID 2>/dev/null || true

echo "Done!"
