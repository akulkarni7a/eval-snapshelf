import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Product } from '@/api/api';

export interface CartState {
  // Products with additional quantity property
  products: Array<Product & { quantity: number }>;
  addProduct: (product: Product) => void;
  reduceProduct: (product: Product) => void;
  clearCart: () => void;
  total: number;
}

const useCartStore = create<CartState>()(
  persist(
    (set) => ({
      products: [],
      total: 0,
      addProduct: (product: Product) =>
        set((state) => {
          const hasProduct = state.products.find((p) => p.id === product.id);
          const newTotal = state.total + +product.product_price;

          if (hasProduct) {
            return {
              total: newTotal,
              products: state.products.map((p) => {
                if (p.id === product.id) {
                  return { ...p, quantity: p.quantity + 1 };
                }
                return p;
              }),
            };
          } else {
            return {
              total: newTotal,
              products: [...state.products, { ...product, quantity: 1 }],
            };
          }
        }),
      reduceProduct: (product: Product) =>
        set((state) => {
          const newTotal = state.total - +product.product_price;
          return {
            total: newTotal,
            products: state.products
              .map((p) => {
                if (p.id === product.id) {
                  return { ...p, quantity: p.quantity - 1 };
                }
                return p;
              })
              .filter((p) => p.quantity > 0),
          };
        }),
      clearCart: () =>
        set(() => {
          return {
            total: 0,
            products: [],
          };
        }),
    }),
    {
      name: 'cart-storage',
      storage: createJSONStorage(() => AsyncStorage),
    }
  )
);

export default useCartStore;
