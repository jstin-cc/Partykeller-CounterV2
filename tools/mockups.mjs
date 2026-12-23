// Liefert die Entwurfsseiten aus docs/inspiration im Browser aus (nur
// public/ und docs/, nur auf diesem Rechner). Aufruf: node tools/mockups.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = Number(process.env.PORT ?? 3198);
const app = express();
for (const dir of ['public', 'docs']) app.use(`/${dir}`, express.static(path.join(root, dir)));
app.listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}/docs/inspiration/`));
