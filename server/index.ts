import express from 'express';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.ts';

const app = createApp();
const port = Number(process.env.PORT ?? 3001);

app.use(express.static(fileURLToPath(new URL('../dist/', import.meta.url))));

app.listen(port, process.env.HOST ?? '127.0.0.1', () => {
  console.log(`Stillroom API listening on port ${port}`);
});
