import express, { Request, Response } from 'express';
import { sql } from 'drizzle-orm';
import { db } from './shop';

const router = express.Router();

// 1. Basic Login Route
router.post('/login', (req: Request, res: Response) => {
  const { password } = req.body;
  const adminPass = process.env.ADMIN_PASSWORD || 'admin';
  if (password === adminPass) {
    res.json({ token: 'admin_token_123' });
  } else {
    res.status(401).json({ error: 'Unauthorized' });
  }
});

// 2. Auth Middleware
const adminAuth = (req: Request, res: Response, next: express.NextFunction) => {
  if (req.headers.authorization === 'Bearer admin_token_123') {
    next();
  } else {
    res.status(401).json({ error: 'Unauthorized' });
  }
};

// 3. Sales Metrics (Server-side aggregated)
router.get('/metrics/sales', adminAuth, async (req: Request, res: Response) => {
  try {
    const { range } = req.query;
    let dateInterval;
    if (range === '30d') dateInterval = sql`INTERVAL '30 days'`;
    else if (range === 'ytd') dateInterval = sql`INTERVAL '1 year'`;
    else dateInterval = sql`INTERVAL '7 days'`;
    
    const result = await db.execute(sql`
      SELECT TO_CHAR(DATE(created_at), 'MM-DD') as date, COUNT(*)::int as total_orders
      FROM orders
      WHERE created_at >= NOW() - ${dateInterval}
      GROUP BY DATE(created_at)
      ORDER BY DATE(created_at) ASC
    `);
    
    // node-postgres returns `{ rows: [...] }`, pg/pollen returns array. Safely handle both:
    res.json(Array.isArray(result) ? result : result.rows || []);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

// 4. Products Metrics
router.get('/metrics/products', adminAuth, async (req: Request, res: Response) => {
  try {
    const { range } = req.query;
    let dateInterval;
    if (range === '30d') dateInterval = sql`INTERVAL '30 days'`;
    else if (range === 'ytd') dateInterval = sql`INTERVAL '1 year'`;
    else dateInterval = sql`INTERVAL '7 days'`;
    
    const result = await db.execute(sql`
      SELECT product_category as category, COUNT(*)::int as count
      FROM products
      WHERE created_at >= NOW() - ${dateInterval}
      GROUP BY product_category
    `);
    
    res.json(Array.isArray(result) ? result : result.rows || []);
  } catch (err: any) {
    res.status(500).json({ error: err.message });
  }
});

export default router;
