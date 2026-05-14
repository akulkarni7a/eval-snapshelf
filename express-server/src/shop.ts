import express, { Request, Response } from 'express';
import { Pool } from 'pg';
import { eq } from 'drizzle-orm';
const router = express.Router();
import { drizzle } from 'drizzle-orm/node-postgres';
import { OrderItem, order_items, orders, products } from './db/schema';

const pool = new Pool({ connectionString: `${process.env.DATABASE_URL}`, ssl: { rejectUnauthorized: false } });
const db = drizzle(pool);

// Error handler for database queries
const handleQueryError = (err: any, res: Response) => {
  console.error('Error executing query:', err);
  res.status(500).json({ error: 'An error occurred while executing the query.' });
};

// Get all products
router.get('/products', async (req: Request, res: Response) => {
  try {
    const rows = await db.select().from(products);
    res.json(rows);
  } catch (err) {
    handleQueryError(err, res);
  }
});

// Get a single product by ID
router.get('/products/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const rows = await db.select().from(products).where(eq(products.id, +id));
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }
    res.json(rows[0]);
  } catch (err) {
    handleQueryError(err, res);
  }
});

const trackEvent = (eventName: string, data: any) => {
  setImmediate(() => {
    const safeData = { ...data };
    if (safeData.email) delete safeData.email; // Ensure no PII is logged
    console.log(JSON.stringify({
      timestamp: new Date().toISOString(),
      event: eventName,
      data: safeData
    }));
  });
};

// Create a new order with multiple products and a user email
router.post('/orders', async (req: Request, res: Response) => {
  try {
    let { email, products: orderBody } = req.body;
    
    // Telemetry: Checkout Initiated
    trackEvent('Checkout Initiated', { productCount: orderBody?.length || 0 });

    // Sanitization Layer
    if (typeof email === 'string') {
      email = email.trim().toLowerCase();
    }

    if (!email || !orderBody || orderBody.length === 0) {
      trackEvent('Validation Failed', { errorMsg: 'Missing email or products', errorCode: 'VALIDATION_ERROR' });
      return res.status(400).json({
        error: 'Missing required fields.',
        code: 'VALIDATION_ERROR',
        diagnostic: 'Please ensure your cart is not empty and you have entered an email address.'
      });
    }

    const order = await db.transaction(async (trx) => {
      const [newOrder] = await trx.insert(orders).values({ customer_email: email }).returning();
      const productPrices = await Promise.all(
        orderBody.map(async (orderItem: any) => {
          const [res] = await db.select().from(products).where(eq(products.id, +orderItem.product_id));
          return res.product_price;
        })
      );

      const orderProducts = await Promise.all(
        orderBody.map(async (orderItem: any, index: number) => {
          const total = (+productPrices[index] * +orderItem.quantity).toFixed(2);
          const [orderProduct] = await trx.insert(order_items).values({ order_id: newOrder.id, product_id: orderItem.product_id, quantity: orderItem.quantity, total: +total }).returning();
          return orderProduct;
        })
      );

      const total = orderProducts.reduce((acc: number, curr: OrderItem) => {
        return acc + curr.total;
      }, 0);

      const [updatedOrder] = await trx
        .update(orders)
        .set({ total: total.toFixed(2) })
        .where(eq(orders.id, newOrder.id))
        .returning();
      return { ...updatedOrder, products: orderProducts };
    });
    
    trackEvent('Validation Succeeded', { orderId: order.id });
    trackEvent('Payment Attempted', { orderId: order.id });

    res.json(order);
  } catch (err: any) {
    trackEvent('Validation Failed', { errorMsg: err.message, errorCode: err.code || 'SYSTEM_ERROR' });
    
    if (err.code === '23514' && err.constraint === 'email_check') {
      return res.status(400).json({ 
        error: 'Invalid email format.', 
        code: 'FORMAT_ERROR',
        diagnostic: 'Please check for extra spaces or invalid characters in your email address.'
      });
    }

    console.error('Error executing query:', err);
    res.status(500).json({ 
      error: 'An internal server error occurred.',
      code: 'SYSTEM_ERROR',
      diagnostic: 'Please try again later or contact support.'
    });
  }
});

export default router;
