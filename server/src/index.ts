import { homedir } from 'node:os';
import { join } from 'node:path';
import { buildApp } from './app.js';
import { createStorage } from './storage.js';

const root = process.env.NOTEPOD_DIR ?? join(homedir(), 'notepod');
const app = buildApp(createStorage(root));
const port = Number(process.env.PORT ?? 5174);
app.listen({ port, host: '127.0.0.1' })
  .then(() => {
    console.log(`notepod server on http://127.0.0.1:${port}  data=${root}`);
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
