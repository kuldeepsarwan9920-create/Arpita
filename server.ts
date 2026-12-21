import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import { z } from 'zod';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const createOrderSchema = z.object({
  amountInRupees: z.number().finite().positive().max(500000),
  receipt: z.string().min(3).max(40).regex(/^[a-zA-Z0-9_\-]+$/),
  notes: z.record(z.string(), z.string().max(120)).optional(),
});

const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(4).max(100),
  razorpay_payment_id: z.string().min(4).max(100),
  razorpay_signature: z.string().min(16).max(200),
});

function getRazorpayKeys(): { keyId: string; keySecret: string } | null {
  const keyId = process.env.RAZORPAY_KEY_ID?.trim() || '';
  const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim() || '';
  if (!keyId || !keySecret) {
    return null;
  }
  return { keyId, keySecret };
}

async function startServer() {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ status: 'ok', service: 'musafir-cafe' });
  });

  app.get('/api/payments/config', (_req: Request, res: Response) => {
    const keys = getRazorpayKeys();
    res.json({
      configured: Boolean(keys),
      keyId: keys ? keys.keyId : null,
      currency: 'INR',
    });
  });

  app.post('/api/payments/create-order', async (req: Request, res: Response) => {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid payment order request.' });
      return;
    }

    const keys = getRazorpayKeys();
    if (!keys) {
      res.status(503).json({
        configured: false,
        error:
          'Online Razorpay payments are not configured yet. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in Settings -> Secrets, or choose Pay at Counter.',
      });
      return;
    }

    const amountPaise = Math.round(parsed.data.amountInRupees * 100);
    if (amountPaise < 100) {
      res.status(400).json({ error: 'Minimum order amount for online payment is Rs. 1.' });
      return;
    }

    try {
      const authHeader = Buffer.from(`${keys.keyId}:${keys.keySecret}`).toString('base64');
      const rzpResponse = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: amountPaise,
          currency: 'INR',
          receipt: parsed.data.receipt,
          notes: parsed.data.notes || {},
        }),
      });

      const payload = (await rzpResponse.json()) as {
        id?: string;
        amount?: number;
        currency?: string;
        error?: { description?: string };
      };

      if (!rzpResponse.ok || !payload.id) {
        res.status(502).json({
          error: payload.error?.description || 'Failed to create Razorpay order.',
        });
        return;
      }

      res.json({
        id: payload.id,
        amount: payload.amount,
        currency: payload.currency || 'INR',
        keyId: keys.keyId,
      });
    } catch {
      res.status(502).json({ error: 'Unable to reach Razorpay payment gateway.' });
    }
  });

  app.post('/api/payments/verify', (req: Request, res: Response) => {
    const parsed = verifyPaymentSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ verified: false, error: 'Invalid payment verification payload.' });
      return;
    }

    const keys = getRazorpayKeys();
    if (!keys) {
      res.status(503).json({ verified: false, error: 'Razorpay credentials are not configured.' });
      return;
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;
    const expectedHex = crypto
      .createHmac('sha256', keys.keySecret)
      .update(`${razorpay_order_id}|${razorpay_payment_id}`)
      .digest('hex');

    const expectedBuf = Buffer.from(expectedHex, 'utf8');
    const receivedBuf = Buffer.from(razorpay_signature, 'utf8');

    const isMatch =
      expectedBuf.length === receivedBuf.length &&
      crypto.timingSafeEqual(expectedBuf, receivedBuf);

    if (!isMatch) {
      res.status(400).json({ verified: false, error: 'Payment signature verification failed.' });
      return;
    }

    res.json({
      verified: true,
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
    });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (req: Request, res: Response) => {
        if (req.path.startsWith('/api/')) {
          res.status(404).json({ error: 'API route not found.' });
          return;
        }
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Musafir Cafe server listening on port ${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
