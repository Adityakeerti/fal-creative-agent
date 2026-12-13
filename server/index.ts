import express from 'express';
import { fileURLToPath } from 'node:url';

const app = express();
const port = Number(process.env.PORT ?? 3001);

app.disable('x-powered-by');
app.use(express.json({ limit: '16kb' }));
app.use(express.static(fileURLToPath(new URL('../dist/', import.meta.url))));

app.listen(port, process.env.HOST ?? '127.0.0.1', () => {
  console.log(`Stillroom API listening on port ${port}`);
});
