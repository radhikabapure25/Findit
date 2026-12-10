import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'node:path';
import { createServer as createViteServer } from 'vite';
import { WEBHOOK_EVENTS, type WebhookEventType } from './src/types/findit';
import {
  computeReportMetrics,
  filterReports,
  validatePartialReportUpdate,
  validateReportInput,
} from './src/utils/reports';
import { findItStore } from './src/server/store';
import { SupabasePermissionError } from './src/server/supabase-store';
import { validateWebhookUrl } from './src/server/webhooks';

const PORT = 3000;
const isProduction = process.env.NODE_ENV === 'production';

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '100kb' }));

  // Health check
  app.get('/api/health', async (_req: Request, res: Response) => {
    try {
      const items = await findItStore.listItems();
      res.json({ status: 'ok', count: items.length });
    } catch (error) {
      console.error('Health check failed:', error);
      res.status(500).json({ error: 'Unable to reach server.' });
    }
  });

  // GET /api/items?search=&type=&category=&sort=
  app.get('/api/items', async (req: Request, res: Response) => {
    try {
      const allItems = await findItStore.listItems();
      const search = typeof req.query.search === 'string' ? req.query.search : '';
      const rawTab = typeof req.query.type === 'string' ? req.query.type : 'all';
      const filterTab =
        rawTab === 'lost' || rawTab === 'found' || rawTab === 'returned'
          ? rawTab
          : 'all';
      const category =
        typeof req.query.category === 'string' ? req.query.category : 'All';
      const rawSort = typeof req.query.sort === 'string' ? req.query.sort : 'newest';
      const sort = rawSort === 'oldest' || rawSort === 'title' ? rawSort : 'newest';

      const items = filterReports(allItems, {
        search,
        filterTab,
        category,
        sort,
      });

      res.json({
        items,
        metrics: computeReportMetrics(allItems),
      });
    } catch (error) {
      console.error('GET /api/items failed:', error);
      res.status(500).json({ error: 'Unable to load reports right now.' });
    }
  });

  // POST /api/items — Create a new lost or found report
  app.post('/api/items', async (req: Request, res: Response) => {
    try {
      const validation = validateReportInput(req.body ?? {});
      if (!validation.ok || !validation.data) {
        res.status(400).json({
          error: 'Please check the required fields and try again.',
          fieldErrors: validation.errors,
        });
        return;
      }

      const item = await findItStore.createItem(validation.data);
      res.status(201).json({ item });
    } catch (error) {
      console.error('POST /api/items failed:', error);
      res.status(500).json({ error: 'Unable to save report right now.' });
    }
  });

  // PUT /api/items/:id — Update an existing report
  app.put('/api/items/:id', async (req: Request, res: Response) => {
    try {
      const validation = validatePartialReportUpdate(req.body ?? {});
      if (!validation.ok || !validation.data) {
        res.status(400).json({
          error: 'Please check the highlighted fields.',
          fieldErrors: validation.errors,
        });
        return;
      }

      const item = await findItStore.updateItem(String(req.params.id), validation.data);
      if (!item) {
        res.status(404).json({ error: 'Report not found.' });
        return;
      }

      res.json({ item });
    } catch (error) {
      if (error instanceof SupabasePermissionError) {
        res.status(403).json({ error: error.message });
        return;
      }
      console.error('PUT /api/items/:id failed:', error);
      res.status(500).json({ error: 'Unable to update report right now.' });
    }
  });

  // PATCH /api/items/:id/return — Mark an item as returned
  app.patch('/api/items/:id/return', async (req: Request, res: Response) => {
    try {
      const item = await findItStore.markItemReturned(String(req.params.id));
      if (!item) {
        res.status(404).json({ error: 'Report not found.' });
        return;
      }
      res.json({ item });
    } catch (error) {
      if (error instanceof SupabasePermissionError) {
        res.status(403).json({ error: error.message });
        return;
      }
      console.error('PATCH /api/items/:id/return failed:', error);
      res.status(500).json({ error: 'Unable to update status right now.' });
    }
  });

  // DELETE /api/items/:id — Delete a report
  app.delete('/api/items/:id', async (req: Request, res: Response) => {
    try {
      const deleted = await findItStore.deleteItem(String(req.params.id));
      if (!deleted) {
        res.status(404).json({ error: 'Report not found.' });
        return;
      }
      res.json({ deletedId: deleted.id });
    } catch (error) {
      if (error instanceof SupabasePermissionError) {
        res.status(403).json({ error: error.message });
        return;
      }
      console.error('DELETE /api/items/:id failed:', error);
      res.status(500).json({ error: 'Unable to delete report right now.' });
    }
  });

  // Server-side webhook integration endpoints (headless backend API for external services)
  app.get('/api/webhooks', async (_req: Request, res: Response) => {
    try {
      const snapshot = await findItStore.getWebhooksSnapshot();
      res.json(snapshot);
    } catch (error) {
      console.error('GET /api/webhooks failed:', error);
      res.status(500).json({ error: 'Unable to load webhooks.' });
    }
  });

  app.post('/api/webhooks', async (req: Request, res: Response) => {
    try {
      const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
      const url = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
      const rawEvents = Array.isArray(req.body?.events) ? req.body.events : [];
      const events = rawEvents.filter((evt: unknown): evt is WebhookEventType =>
        typeof evt === 'string' &&
        (WEBHOOK_EVENTS as readonly string[]).includes(evt),
      );
      const urlCheck = validateWebhookUrl(url);
      if (name.length < 2 || !urlCheck.ok || events.length === 0) {
        res.status(400).json({
          error: urlCheck.error ?? 'Invalid webhook configuration.',
        });
        return;
      }
      const result = await findItStore.createWebhook({ name, url, events });
      res.status(201).json(result);
    } catch (error) {
      console.error('POST /api/webhooks failed:', error);
      res.status(500).json({ error: 'Unable to register webhook.' });
    }
  });

  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'Endpoint not found.' });
  });

  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FindIt server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start FindIt server:', err);
  process.exit(1);
});
