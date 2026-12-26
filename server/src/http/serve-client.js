import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import express, { Router } from 'express';

const clientDist = fileURLToPath(new URL('../../../client/dist', import.meta.url));

/** Serves the built storefront, if there is one. In development Vite serves it instead. */
export function serveClient() {
  const router = Router();
  if (!existsSync(clientDist)) return router;

  router.use(express.static(clientDist));
  // Pages such as /cart exist only in the browser, so they all start from index.html.
  // Paths with a dot are files, and a missing file should stay a 404.
  router.get(/^[^.]*$/, (req, res) => res.sendFile('index.html', { root: clientDist }));
  return router;
}
