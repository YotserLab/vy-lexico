// Shim de teste: emite o caminho absoluto real do wasm do sql.js no filesystem,
// substituindo o import estilo Vite (`?url`) que aponta para uma URL de dev-server.
import path from 'node:path';

const wasmPath = path.resolve(
  __dirname,
  '../node_modules/sql.js/dist/sql-wasm.wasm',
);
export default wasmPath;
