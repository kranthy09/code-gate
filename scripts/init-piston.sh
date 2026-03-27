#!/bin/bash

# Wait for Piston API to be ready
echo "Waiting for Piston API to start..."
for i in {1..30}; do
  if curl -s http://piston:2000/ > /dev/null 2>&1; then
    echo "✓ Piston API is ready"
    break
  fi
  echo "  Waiting... ($i/30)"
  sleep 1
done

# Install required language runtimes
echo "Installing language runtimes..."

# Using space-separated string instead of bash array for sh compatibility
LANGUAGES="python3 javascript java cpp c go rust"

for lang in $LANGUAGES; do
  echo "Installing $lang..."
  curl -s -X POST http://piston:2000/api/v2/packages \
    -H 'Content-Type: application/json' \
    -d "{\"language\":\"$lang\"}" > /dev/null 2>&1
  sleep 2
done

echo "✓ Runtime initialization complete"
