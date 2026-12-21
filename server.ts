import dotenv from 'dotenv';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import type { BasketEntry, PriceLockPayload } from './shared/types.js';
import {
  ADD_ON_CATALOG,
  CAMPUS_GATES,
  FLAVOR_OPTIONS,
  RESTAURANT_OUTLETS,
  USUAL_ORDER_TEMPLATES,
  computePriceBreakdown,
  getGateById,
} from './server/campusCatalog.js';
import { runMealComparePipeline } from './server/mcpAdapter.js';
import { askCampusConcierge, parseCravingQuery } from './server/geminiClient.js';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = Number(process.env.PORT ?? 3000);

app.use(express.json({ limit: '1mb' }));

// GET /api/catalog — bootstrap campus gates, flavors, usual orders, and add-ons
app.get('/api/catalog', (_req, res) => {
  res.json({
    gates: CAMPUS_GATES,
    flavors: FLAVOR_OPTIONS,
    addOns: ADD_ON_CATALOG,
    usualOrders: USUAL_ORDER_TEMPLATES,
    outletCount: RESTAURANT_OUTLETS.length,
    qualityFloor: 3.8,
  });
});

// POST /api/compare — execute 2-stage Swiggy MCP comparison pipeline
app.post('/api/compare', (req, res) => {
  try {
    const result = runMealComparePipeline(req.body ?? {});
    res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Comparison pipeline error.';
    res.status(500).json({ error: message });
  }
});

// POST /api/quote — compute exact quote with optional Smart Optimiser add-on
app.post('/api/quote', (req, res) => {
  try {
    const {
      outletId,
      items = [],
      gateId,
      saverPassActive = true,
    } = req.body as {
      outletId: string;
      items: Array<{ menuItemId?: string; itemKey?: string; quantity: number }>;
      gateId?: string;
      saverPassActive?: boolean;
    };

    const outlet = RESTAURANT_OUTLETS.find((o) => o.id === outletId);
    if (!outlet) {
      res.status(404).json({ error: 'Selected outlet not found.' });
      return;
    }

    const gate = getGateById(gateId);
    const matchedItems = items
      .map((entry) => {
        const menu =
          outlet.menuItems.find((m) => m.id === entry.menuItemId) ??
          outlet.menuItems.find((m) => m.itemKey === entry.itemKey);
        if (!menu) return null;
        const qty = Math.max(1, Math.min(20, Number(entry.quantity) || 1));
        return {
          itemKey: menu.itemKey,
          menuItemId: menu.id,
          name: menu.name,
          quantity: qty,
          unitPrice: menu.basePrice,
          lineTotal: menu.basePrice * qty,
          isVeg: menu.isVeg,
          imageKey: menu.imageKey,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (matchedItems.length === 0) {
      res.status(400).json({ error: 'No matching menu items for this outlet.' });
      return;
    }

    const subtotal = matchedItems.reduce((s, i) => s + i.lineTotal, 0);
    const existingKeys = new Set(matchedItems.map((m) => m.itemKey));
    const breakdown = computePriceBreakdown(subtotal, outlet, gate, saverPassActive, existingKeys);

    res.json({
      outletId: outlet.id,
      outletName: outlet.name,
      rating: outlet.rating,
      campusRepeatPct: outlet.campusRepeatPct,
      etaMinutes: outlet.baseEtaMin + gate.extraEtaMin,
      matchedItems,
      breakdown,
      availableAddOns: outlet.menuItems.filter((m) => m.isAddOn && !existingKeys.has(m.itemKey)),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to calculate quote.';
    res.status(500).json({ error: message });
  }
});

// POST /api/price-lock — issue a 10-minute Price Lock confirmation payload for Swiggy checkout handoff
app.post('/api/price-lock', (req, res) => {
  try {
    const {
      outletId,
      items = [],
      gateId,
      saverPassActive = true,
    } = req.body as {
      outletId: string;
      items: Array<{ menuItemId?: string; itemKey?: string; quantity: number }>;
      gateId?: string;
      saverPassActive?: boolean;
    };

    const outlet = RESTAURANT_OUTLETS.find((o) => o.id === outletId);
    if (!outlet) {
      res.status(404).json({ error: 'Selected outlet not found.' });
      return;
    }

    const gate = getGateById(gateId);
    const matchedItems = items
      .map((entry) => {
        const menu =
          outlet.menuItems.find((m) => m.id === entry.menuItemId) ??
          outlet.menuItems.find((m) => m.itemKey === entry.itemKey);
        if (!menu) return null;
        const qty = Math.max(1, Math.min(20, Number(entry.quantity) || 1));
        return {
          itemKey: menu.itemKey,
          menuItemId: menu.id,
          name: menu.name,
          quantity: qty,
          unitPrice: menu.basePrice,
          lineTotal: menu.basePrice * qty,
          isVeg: menu.isVeg,
          imageKey: menu.imageKey,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    if (matchedItems.length === 0) {
      res.status(400).json({ error: 'Cannot lock an empty order.' });
      return;
    }

    const subtotal = matchedItems.reduce((s, i) => s + i.lineTotal, 0);
    const existingKeys = new Set(matchedItems.map((m) => m.itemKey));
    const breakdown = computePriceBreakdown(subtotal, outlet, gate, saverPassActive, existingKeys);

    const now = new Date();
    const durationSeconds = 600; // 10 minutes
    const expires = new Date(now.getTime() + durationSeconds * 1000);
    const lockId = `MC-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;

    const payload: PriceLockPayload = {
      lockId,
      lockedAt: now.toISOString(),
      expiresAt: expires.toISOString(),
      durationSeconds,
      outletId: outlet.id,
      outletName: outlet.name,
      gate,
      matchedItems,
      breakdown,
      etaMinutes: outlet.baseEtaMin + gate.extraEtaMin,
      handoffTarget: 'Swiggy Food Checkout (Authorised Integration Handoff)',
    };

    res.json(payload);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to lock price.';
    res.status(500).json({ error: message });
  }
});

// POST /api/concierge — server-side Gemini Campus Concierge grounded in real catalog math
app.post('/api/concierge', async (req, res) => {
  try {
    const {
      message,
      gateId = 'hostel-4',
      saverPassActive = true,
      monthlySpent = 540,
      monthlyLimit = 1200,
    } = req.body as {
      message?: string;
      gateId?: string;
      saverPassActive?: boolean;
      monthlySpent?: number;
      monthlyLimit?: number;
    };

    if (!message || !message.trim()) {
      res.status(400).json({ error: 'Please type a craving or budget question first.' });
      return;
    }

    const response = await askCampusConcierge({
      message: message.trim().slice(0, 500),
      gateId,
      saverPassActive,
      monthlySpent: Number(monthlySpent) || 0,
      monthlyLimit: Number(monthlyLimit) || 1200,
    });

    res.json(response);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI Concierge request failed.';
    const status = message.includes('GEMINI_API_KEY') ? 503 : 502;
    res.status(status).json({ error: message });
  }
});

// POST /api/parse-craving — server-side Gemini natural-language dish query to filters
app.post('/api/parse-craving', async (req, res) => {
  try {
    const { craving } = req.body as { craving?: string };
    if (!craving || !craving.trim()) {
      res.status(400).json({ error: 'Please enter a dish or craving.' });
      return;
    }

    const parsed = await parseCravingQuery(craving.trim().slice(0, 300));
    res.json(parsed);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unable to parse craving with AI.';
    const status = message.includes('GEMINI_API_KEY') ? 503 : 502;
    res.status(status).json({ error: message });
  }
});

// Simple health endpoint
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, mode: process.env.NODE_ENV ?? 'development' });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MealCompare server running on http://localhost:${PORT}`);
  });
}

startServer();

// Keep type reference cleanly used
export type { BasketEntry };
