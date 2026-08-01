import { createContext, useCallback, useContext, useMemo } from 'react';
import toast from 'react-hot-toast';
import {
  useAddToCart,
  useApplyDiscount,
  useCart,
  useClearCart,
  useRemoveCartItem,
  useRemoveDiscount,
  useUpdateCartItem,
} from '@/lib/queries';
import { useAuth } from './AuthContext';
import { useUI } from './UIContext';

const CartContext = createContext(null);

const EMPTY_CART = {
  id: null,
  items: [],
  subtotal: 0,
  discountTotal: 0,
  shippingTotal: 0,
  taxTotal: 0,
  total: 0,
  currency: 'INR',
  discount: null,
  shippingAddress: null,
  shippingMethod: null,
  itemCount: 0,
};

function reportError(error, fallback) {
  toast.error(error?.message || fallback);
}

export function CartProvider({ children }) {
  const { isApproved } = useAuth();
  const { openCart } = useUI();

  const cartQuery = useCart({ enabled: isApproved });
  const addMutation = useAddToCart();
  const updateMutation = useUpdateCartItem();
  const removeMutation = useRemoveCartItem();
  const clearMutation = useClearCart();
  const applyDiscountMutation = useApplyDiscount();
  const removeDiscountMutation = useRemoveDiscount();

  const cart = cartQuery.data ?? EMPTY_CART;

  const addItem = useCallback(
    async ({ variantId, quantity = 1, title, openDrawer = true }) => {
      try {
        await addMutation.mutateAsync({ variantId, quantity });
        toast.success(title ? `${title} added to your bag` : 'Added to your bag');
        if (openDrawer) openCart();
        return true;
      } catch (error) {
        reportError(error, 'We could not add that piece to your bag.');
        return false;
      }
    },
    [addMutation, openCart],
  );

  const updateItem = useCallback(
    async (itemId, quantity) => {
      try {
        await updateMutation.mutateAsync({ itemId, quantity });
        return true;
      } catch (error) {
        reportError(error, 'We could not update that quantity.');
        return false;
      }
    },
    [updateMutation],
  );

  const removeItem = useCallback(
    async (itemId) => {
      try {
        await removeMutation.mutateAsync(itemId);
        toast.success('Removed from your bag');
        return true;
      } catch (error) {
        reportError(error, 'We could not remove that item.');
        return false;
      }
    },
    [removeMutation],
  );

  const clear = useCallback(async () => {
    try {
      await clearMutation.mutateAsync();
      return true;
    } catch (error) {
      reportError(error, 'We could not empty your bag.');
      return false;
    }
  }, [clearMutation]);

  const applyDiscount = useCallback(
    async (code) => {
      try {
        await applyDiscountMutation.mutateAsync(code);
        toast.success(`Code ${code.toUpperCase()} applied`);
        return true;
      } catch (error) {
        reportError(error, 'That code is not valid for this bag.');
        return false;
      }
    },
    [applyDiscountMutation],
  );

  const removeDiscount = useCallback(async () => {
    try {
      await removeDiscountMutation.mutateAsync();
      return true;
    } catch (error) {
      reportError(error, 'We could not remove that code.');
      return false;
    }
  }, [removeDiscountMutation]);

  const value = useMemo(
    () => ({
      cart,
      items: cart.items ?? [],
      itemCount: cart.itemCount ?? (cart.items ?? []).reduce((n, i) => n + i.quantity, 0),
      isLoading: cartQuery.isLoading && isApproved,
      isFetching: cartQuery.isFetching,
      isError: cartQuery.isError,
      error: cartQuery.error,
      refetch: cartQuery.refetch,
      addItem,
      updateItem,
      removeItem,
      clear,
      applyDiscount,
      removeDiscount,
      isMutating:
        addMutation.isPending ||
        updateMutation.isPending ||
        removeMutation.isPending ||
        clearMutation.isPending,
      isApplyingDiscount: applyDiscountMutation.isPending || removeDiscountMutation.isPending,
    }),
    [
      cart,
      cartQuery.isLoading,
      cartQuery.isFetching,
      cartQuery.isError,
      cartQuery.error,
      cartQuery.refetch,
      isApproved,
      addItem,
      updateItem,
      removeItem,
      clear,
      applyDiscount,
      removeDiscount,
      addMutation.isPending,
      updateMutation.isPending,
      removeMutation.isPending,
      clearMutation.isPending,
      applyDiscountMutation.isPending,
      removeDiscountMutation.isPending,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCartState() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCartState must be used inside <CartProvider>');
  return ctx;
}
