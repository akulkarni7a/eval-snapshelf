const API_URL = process.env.EXPO_PUBLIC_API_URL;

export const adminLogin = async (password: string) => {
  const res = await fetch(`${API_URL}/admin/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password })
  });
  if (!res.ok) throw new Error('Login failed');
  return res.json();
};

export const fetchSalesMetrics = async (token: string, range: string) => {
  const res = await fetch(`${API_URL}/admin/metrics/sales?range=${range}`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) throw new Error('Failed to fetch sales');
  return res.json();
};

export const fetchProductMetrics = async (token: string, range: string) => {
  const res = await fetch(`${API_URL}/admin/metrics/products?range=${range}`, {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) throw new Error('Failed to fetch products');
  return res.json();
};
