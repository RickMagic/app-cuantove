import { useCallback, useMemo, useState } from 'react';

export type CartCurrency = 'USD' | 'VES' | 'EUR';

export interface CartItem {
  id: string;
  name: string;
  currency: CartCurrency;
  unitPrice: number;
  qty: number;
  iva: boolean;
  checked: boolean;
}

interface StoredCart {
  items: CartItem[];
  budgetUsd: number | null;
}

const CART_STORAGE_KEY = 'cuantove.cart.v1';

const DEFAULT_CART: StoredCart = {
  items: [],
  budgetUsd: null,
};

function isValidCartItem(value: unknown): value is CartItem {
  if (!value || typeof value !== 'object') return false;
  const item = value as Partial<CartItem>;
  return (
    typeof item.id === 'string' &&
    typeof item.name === 'string' &&
    (item.currency === 'USD' ||
      item.currency === 'VES' ||
      item.currency === 'EUR') &&
    typeof item.unitPrice === 'number' &&
    Number.isFinite(item.unitPrice) &&
    item.unitPrice > 0 &&
    typeof item.qty === 'number' &&
    Number.isInteger(item.qty) &&
    item.qty >= 1 &&
    typeof item.iva === 'boolean' &&
    typeof item.checked === 'boolean'
  );
}

function readStoredCart(): StoredCart {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return DEFAULT_CART;
    const parsed = JSON.parse(raw) as Partial<StoredCart>;
    const items = Array.isArray(parsed.items)
      ? parsed.items.filter(isValidCartItem)
      : [];
    const budgetUsd =
      typeof parsed.budgetUsd === 'number' &&
      Number.isFinite(parsed.budgetUsd) &&
      parsed.budgetUsd > 0
        ? parsed.budgetUsd
        : null;
    return { items, budgetUsd };
  } catch {
    return DEFAULT_CART;
  }
}

function persistCart(next: StoredCart): void {
  try {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignorar restricciones de almacenamiento
  }
}

export function useMarketCart() {
  const [cart, setCart] = useState<StoredCart>(readStoredCart);

  const updateCart = useCallback(
    (updater: (prev: StoredCart) => StoredCart) => {
      setCart((prev) => {
        const next = updater(prev);
        persistCart(next);
        return next;
      });
    },
    [],
  );

  const addItem = useCallback(
    (input: {
      name: string;
      currency: CartCurrency;
      unitPrice: number;
      iva: boolean;
    }) => {
      if (!Number.isFinite(input.unitPrice) || input.unitPrice <= 0) return;
      updateCart((prev) => {
        const cleanName =
          input.name.trim() || `Producto #${prev.items.length + 1}`;
        const nextItem: CartItem = {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          name: cleanName,
          currency: input.currency,
          unitPrice: input.unitPrice,
          qty: 1,
          iva: input.iva,
          checked: true,
        };
        return {
          ...prev,
          items: [nextItem, ...prev.items],
        };
      });
    },
    [updateCart],
  );

  const toggleItem = useCallback(
    (id: string) => {
      updateCart((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === id ? { ...item, checked: !item.checked } : item,
        ),
      }));
    },
    [updateCart],
  );

  const incrementQty = useCallback(
    (id: string) => {
      updateCart((prev) => ({
        ...prev,
        items: prev.items.map((item) =>
          item.id === id && item.qty < 99
            ? { ...item, qty: item.qty + 1 }
            : item,
        ),
      }));
    },
    [updateCart],
  );

  const decrementQty = useCallback(
    (id: string) => {
      updateCart((prev) => ({
        ...prev,
        items: prev.items
          .map((item) =>
            item.id === id ? { ...item, qty: item.qty - 1 } : item,
          )
          .filter((item) => item.qty > 0),
      }));
    },
    [updateCart],
  );

  const removeItem = useCallback(
    (id: string) => {
      updateCart((prev) => ({
        ...prev,
        items: prev.items.filter((item) => item.id !== id),
      }));
    },
    [updateCart],
  );

  const clearCart = useCallback(() => {
    updateCart((prev) => ({
      ...prev,
      items: [],
    }));
  }, [updateCart]);

  const setBudgetUsd = useCallback(
    (budgetUsd: number | null) => {
      const normalized =
        budgetUsd !== null && Number.isFinite(budgetUsd) && budgetUsd > 0
          ? budgetUsd
          : null;
      updateCart((prev) => ({ ...prev, budgetUsd: normalized }));
    },
    [updateCart],
  );

  const activeCount = useMemo(
    () =>
      cart.items.reduce(
        (sum, item) => (item.checked ? sum + item.qty : sum),
        0,
      ),
    [cart.items],
  );

  return {
    items: cart.items,
    budgetUsd: cart.budgetUsd,
    activeCount,
    addItem,
    toggleItem,
    incrementQty,
    decrementQty,
    removeItem,
    clearCart,
    setBudgetUsd,
  };
}
