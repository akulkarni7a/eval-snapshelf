import express, { Request, Response } from 'express';
import { Pool } from 'pg';
import { eq } from 'drizzle-orm';
const router = express.Router();
import { drizzle } from 'drizzle-orm/node-postgres';
import { OrderItem, order_items, orders, products } from './db/schema';

const pool = new Pool({ connectionString: `${process.env.DATABASE_URL}`, ssl: { rejectUnauthorized: false } });
const db = drizzle(pool);

// Error handler for database queries
const handleQueryError = (err: any, res: Response, statusCode: number = 500) => {
  console.error('Error executing query:', err);
  const errorMessage = statusCode < 500 && err.message 
    ? err.message 
    : 'An error occurred while executing the query.';
  res.status(statusCode).json({ error: errorMessage });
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

// Create a new order with multiple products and a user email
router.post('/orders', async (req: Request, res: Response) => {
  try {
    const { email, products: orderBody } = req.body;

    if (!email || !orderBody || !Array.isArray(orderBody) || orderBody.length === 0) {
      return handleQueryError(new Error("Missing or invalid email or products"), res, 400);
    }

    const order = await db.transaction(async (trx) => {
      const [newOrder] = await trx.insert(orders).values({ customer_email: email }).returning();
      const productPrices = await Promise.all(
        orderBody.map(async (orderItem: any) => {
          // Fix 1: Use trx instead of db
          // Fix 2: Rename res to productResult to prevent shadowing
          const [productResult] = await trx.select().from(products).where(eq(products.id, +orderItem.product_id));
          
          // Fix 3: Validate existence
          if (!productResult) {
            throw new Error(`Product with ID ${orderItem.product_id} not found.`);
          }
          
          return productResult.product_price;
        })
      );

      const orderProducts = await Promise.all(
        orderBody.map(async (orderItem: any, index: number) => {
          const total = (+productPrices[index] * +orderItem.quantity).toFixed(2);
          const [orderProduct] = await trx.insert(order_items).values({ order_id: newOrder.id, product_id: orderItem.product_id, quantity: orderItem.quantity, total: +total }).returning();
          return orderProduct;
        })
      );

      // Update the total price of the order
      const total = orderProducts.reduce((acc: number, curr: OrderItem) => {
        return acc + curr.total;
      }, 0);

      const [updatedOrder] = await trx
        .update(orders)
        .set({ total: +total.toFixed(2) })
        .where(eq(orders.id, newOrder.id))
        .returning();
      return { ...updatedOrder, products: orderProducts };
    });
    res.json(order);
  } catch (err: any) {
    if (err.message && err.message.includes('not found')) {
      handleQueryError(err, res, 400);
    } else {
      handleQueryError(err, res);
    }
  }
});

export default router;
