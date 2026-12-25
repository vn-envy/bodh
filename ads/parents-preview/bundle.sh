cd "$(dirname "$0")" && NODE_PATH=npm/node_modules npm/node_modules/.bin/esbuild src/main.js --bundle --format=esm --target=es2022 --outfile=film.out.js --log-level=warning
