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

// Create a new order with multiple products and a user email
router.post('/orders', async (req: Request, res: Response) => {
  try {
    const { email, products: orderBody } = req.body;

    let attempts = 0;
    const maxAttempts = 3;
    let order;

    while (attempts < maxAttempts) {
      try {
        order = await db.transaction(async (trx) => {
          // 1. Create the top-level order
          const [newOrder] = await trx.insert(orders).values({ customer_email: email }).returning();

          // 2. Fetch current product prices strictly within the transaction scope, sequentially
          const productPrices: number[] = [];
          for (const orderItem of orderBody) {
            const [res] = await trx.select().from(products).where(eq(products.id, +orderItem.product_id));
            if (!res) {
              throw new Error(`Product not found: ${orderItem.product_id}`);
            }
            productPrices.push(res.product_price);
          }

          // 3. Batch insert all order items at once
          let orderProducts: OrderItem[] = [];
          if (orderBody.length > 0) {
            const orderItemsToInsert = orderBody.map((orderItem: any, index: number) => {
              const itemTotal = (+productPrices[index] * +orderItem.quantity).toFixed(2);
              return {
                order_id: newOrder.id,
                product_id: orderItem.product_id,
                quantity: orderItem.quantity,
                total: +itemTotal
              };
            });
            
            // Execute as a single batched database query
            orderProducts = await trx.insert(order_items).values(orderItemsToInsert).returning();
          }

          // 4. Update the total price of the order
          const total = orderProducts.reduce((acc: number, curr: OrderItem) => {
            return acc + Number(curr.total);
          }, 0);

          const [updatedOrder] = await trx
            .update(orders)
            .set({ total: +total.toFixed(2) })
            .where(eq(orders.id, newOrder.id))
            .returning();
            
          return { ...updatedOrder, products: orderProducts };
        });
        
        // If the transaction succeeds, break out of the retry loop
        break;
      } catch (err: any) {
        attempts++;
        if (attempts >= maxAttempts) {
          throw err; // Out of attempts, pass error to the outer catch handler
        }
        // Small delay before retrying for transient issues (e.g., deadlocks, connection resets)
        await new Promise(resolve => setTimeout(resolve, 100 * attempts));
      }
    }

    res.json(order);
  } catch (err) {
    handleQueryError(err, res);
  }
});

export default router;
