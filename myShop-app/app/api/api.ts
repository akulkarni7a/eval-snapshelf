const API_URL = process.env.EXPO_PUBLIC_API_URL;

export interface Product {
  id: number;
  product_name: string;
  product_category: string;
  product_description: string;
  product_price: number;
  product_stock: number;
  product_image: string;
}

interface CreateOrder {
  email: string;
  products: Array<{ product_id: number; quantity: number }>;
}

export interface Order {
  id: number;
  order_date: Date;
  customer_email: string;
  total: number;
}

export async function fetchProducts(): Promise<Product[]> {
  try {
    const response = await fetch(`${API_URL}/products`);
    if (!response.ok) {
      throw new Error('Failed to fetch products.');
    }
    return await response.json();
  } catch (error) {
    console.error('Error fetching products:', error);
    return [];
  }
}

export async function fetchProductDetails(productId: number): Promise<Product | null> {
  try {
    const response = await fetch(`${API_URL}/products/${productId}`);
    if (!response.ok) {
      throw new Error('Failed to fetch product details.');
    }
    return await response.json();
  } catch (error) {
    console.error('Error fetching product details:', error);
    return null;
  }
}

export interface ErrorResponse {
  error: string;
  code: string;
  diagnostic: string;
}

export async function createOrder(orderData: CreateOrder): Promise<Order | { errorResponse: ErrorResponse }> {
  try {
    const response = await fetch(`${API_URL}/orders`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(orderData),
    });

    if (!response.ok) {
       const errorData = await response.json();
       return { errorResponse: errorData };
    }
    return await response.json();
  } catch (error) {
    console.error('Error creating order:', error);
    return { errorResponse: { error: 'Network Error', code: 'SYSTEM_ERROR', diagnostic: 'Please check your connection.' } };
  }
}
