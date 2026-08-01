import {
  useQuery,
  useInfiniteQuery,
  useMutation,
  useQueryClient,
  keepPreviousData,
} from '@tanstack/react-query';
import api from './api';
import { PAGE_SIZE } from './constants';

/* ------------------------------------------------------------------ */
/* Query keys                                                          */
/* ------------------------------------------------------------------ */

export const qk = {
  me: ['auth', 'me'],
  addresses: ['auth', 'addresses'],
  products: (params) => ['products', 'list', params],
  productsInfinite: (params) => ['products', 'infinite', params],
  product: (slug) => ['products', 'detail', slug],
  related: (slug) => ['products', 'related', slug],
  suggest: (q) => ['products', 'suggest', q],
  categories: ['categories'],
  collections: ['collections'],
  collection: (slug) => ['collections', slug],
  cart: ['cart'],
  shippingOptions: ['cart', 'shipping-options'],
  orders: (params) => ['orders', 'list', params],
  order: (id) => ['orders', 'detail', id],
  paymentMethods: ['payments', 'methods'],
  page: (key) => ['content', 'page', key],
  settings: ['content', 'settings'],
  faqs: ['content', 'faqs'],
};

const STALE = {
  short: 30 * 1000,
  medium: 5 * 60 * 1000,
  long: 30 * 60 * 1000,
};

/** Strips empty values so query strings stay clean. */
export function compactParams(params = {}) {
  const out = {};
  Object.entries(params).forEach(([key, value]) => {
    if (value === undefined || value === null || value === '' ) return;
    if (Array.isArray(value)) {
      if (!value.length) return;
      out[key] = value.join(',');
      return;
    }
    out[key] = value;
  });
  return out;
}

/* ------------------------------------------------------------------ */
/* Auth                                                                */
/* ------------------------------------------------------------------ */

export function useMe(options = {}) {
  return useQuery({
    queryKey: qk.me,
    queryFn: async () => (await api.get('/auth/me')).data?.user ?? null,
    staleTime: STALE.medium,
    retry: false,
    ...options,
  });
}

export function useLogin() {
  return useMutation({
    mutationFn: async (payload) => (await api.post('/auth/login', payload)).data,
  });
}

export function useRegister() {
  return useMutation({
    mutationFn: async (payload) => (await api.post('/auth/register', payload)).data,
  });
}

export function useLogout() {
  return useMutation({
    mutationFn: async () => (await api.post('/auth/logout')).data,
  });
}

export function useForgotPassword() {
  return useMutation({
    mutationFn: async (payload) => (await api.post('/auth/forgot-password', payload)).data,
  });
}

export function useResetPassword() {
  return useMutation({
    mutationFn: async (payload) => (await api.post('/auth/reset-password', payload)).data,
  });
}

export function useChangePassword() {
  return useMutation({
    mutationFn: async (payload) => (await api.post('/auth/change-password', payload)).data,
  });
}

export function useUpdateProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => (await api.patch('/auth/me', payload)).data,
    onSuccess: (data) => {
      const user = data?.user ?? data;
      if (user) qc.setQueryData(qk.me, user);
    },
  });
}

/* ---- Addresses ---- */

export function useAddresses(options = {}) {
  return useQuery({
    queryKey: qk.addresses,
    queryFn: async () => {
      const { data } = await api.get('/auth/addresses');
      return data?.addresses ?? data ?? [];
    },
    staleTime: STALE.medium,
    ...options,
  });
}

function useAddressMutation(mutationFn) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.addresses });
      qc.invalidateQueries({ queryKey: qk.me });
    },
  });
}

export function useCreateAddress() {
  return useAddressMutation(async (payload) => (await api.post('/auth/addresses', payload)).data);
}

export function useUpdateAddress() {
  return useAddressMutation(
    async ({ id, ...payload }) => (await api.patch(`/auth/addresses/${id}`, payload)).data,
  );
}

export function useDeleteAddress() {
  return useAddressMutation(async (id) => (await api.delete(`/auth/addresses/${id}`)).data);
}

export function useSetDefaultAddress() {
  return useAddressMutation(
    async (id) => (await api.post(`/auth/addresses/${id}/default`)).data,
  );
}

/* ------------------------------------------------------------------ */
/* Catalog                                                             */
/* ------------------------------------------------------------------ */

export function useProducts(params = {}, options = {}) {
  const query = compactParams({ limit: PAGE_SIZE, ...params });
  return useQuery({
    queryKey: qk.products(query),
    queryFn: async () => {
      const { data, meta } = await api.get('/products', { params: query });
      return { items: data?.products ?? data ?? [], meta };
    },
    placeholderData: keepPreviousData,
    staleTime: STALE.short,
    ...options,
  });
}

export function useInfiniteProducts(params = {}, options = {}) {
  const query = compactParams({ limit: PAGE_SIZE, ...params });
  return useInfiniteQuery({
    queryKey: qk.productsInfinite(query),
    initialPageParam: 1,
    queryFn: async ({ pageParam }) => {
      const { data, meta } = await api.get('/products', {
        params: { ...query, page: pageParam },
      });
      return { items: data?.products ?? data ?? [], meta };
    },
    getNextPageParam: (lastPage) => {
      const meta = lastPage?.meta;
      if (!meta) return undefined;
      return meta.page < meta.pages ? meta.page + 1 : undefined;
    },
    staleTime: STALE.short,
    ...options,
  });
}

export function useProduct(slug, options = {}) {
  return useQuery({
    queryKey: qk.product(slug),
    queryFn: async () => {
      const { data } = await api.get(`/products/${slug}`);
      return data?.product ?? data;
    },
    enabled: Boolean(slug),
    staleTime: STALE.short,
    ...options,
  });
}

export function useRelatedProducts(slug, options = {}) {
  return useQuery({
    queryKey: qk.related(slug),
    queryFn: async () => {
      const { data } = await api.get(`/products/${slug}/related`);
      return data?.products ?? data ?? [];
    },
    enabled: Boolean(slug),
    staleTime: STALE.medium,
    ...options,
  });
}

export function useSearchSuggest(term, options = {}) {
  const q = (term || '').trim();
  return useQuery({
    queryKey: qk.suggest(q),
    queryFn: async () => {
      const { data } = await api.get('/products/search/suggest', { params: { q } });
      return {
        products: data?.products ?? [],
        categories: data?.categories ?? [],
        collections: data?.collections ?? [],
      };
    },
    enabled: q.length >= 2,
    staleTime: STALE.short,
    placeholderData: keepPreviousData,
    ...options,
  });
}

export function useCategories(options = {}) {
  return useQuery({
    queryKey: qk.categories,
    queryFn: async () => {
      const { data } = await api.get('/categories');
      return data?.categories ?? data ?? [];
    },
    staleTime: STALE.long,
    ...options,
  });
}

export function useCollections(options = {}) {
  return useQuery({
    queryKey: qk.collections,
    queryFn: async () => {
      const { data } = await api.get('/collections');
      return data?.collections ?? data ?? [];
    },
    staleTime: STALE.long,
    ...options,
  });
}

export function useCollection(slug, options = {}) {
  return useQuery({
    queryKey: qk.collection(slug),
    queryFn: async () => {
      const { data } = await api.get(`/collections/${slug}`);
      return data?.collection ?? data;
    },
    enabled: Boolean(slug),
    staleTime: STALE.medium,
    ...options,
  });
}

/* ------------------------------------------------------------------ */
/* Cart                                                                */
/* ------------------------------------------------------------------ */

function pickCart(data) {
  return data?.cart ?? data ?? null;
}

export function useCart(options = {}) {
  return useQuery({
    queryKey: qk.cart,
    queryFn: async () => pickCart((await api.get('/cart')).data),
    staleTime: STALE.short,
    ...options,
  });
}

function useCartMutation(mutationFn, extra = {}) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (data, ...rest) => {
      const cart = pickCart(data);
      if (cart) qc.setQueryData(qk.cart, cart);
      else qc.invalidateQueries({ queryKey: qk.cart });
      extra.onSuccess?.(data, ...rest);
    },
    ...(extra.onError ? { onError: extra.onError } : {}),
  });
}

export function useAddToCart(extra) {
  return useCartMutation(
    async ({ variantId, quantity = 1 }) =>
      (await api.post('/cart/items', { variantId, quantity })).data,
    extra,
  );
}

export function useUpdateCartItem(extra) {
  return useCartMutation(
    async ({ itemId, quantity }) =>
      (await api.patch(`/cart/items/${itemId}`, { quantity })).data,
    extra,
  );
}

export function useRemoveCartItem(extra) {
  return useCartMutation(
    async (itemId) => (await api.delete(`/cart/items/${itemId}`)).data,
    extra,
  );
}

export function useClearCart(extra) {
  return useCartMutation(async () => (await api.delete('/cart')).data, extra);
}

export function useApplyDiscount(extra) {
  return useCartMutation(
    async (code) => (await api.post('/cart/discount', { code })).data,
    extra,
  );
}

export function useRemoveDiscount(extra) {
  return useCartMutation(async () => (await api.delete('/cart/discount')).data, extra);
}

export function useSetCartShippingAddress(extra) {
  return useCartMutation(
    async (address) => (await api.post('/cart/shipping-address', address)).data,
    extra,
  );
}

export function useShippingOptions(options = {}) {
  return useQuery({
    queryKey: qk.shippingOptions,
    queryFn: async () => {
      const { data } = await api.get('/cart/shipping-options');
      return data?.options ?? data ?? [];
    },
    staleTime: STALE.medium,
    ...options,
  });
}

export function useSetShippingMethod(extra) {
  return useCartMutation(
    async (optionId) => (await api.post('/cart/shipping-method', { optionId })).data,
    extra,
  );
}

/* ------------------------------------------------------------------ */
/* Checkout, payments & orders                                         */
/* ------------------------------------------------------------------ */

export function usePaymentMethods(options = {}) {
  return useQuery({
    queryKey: qk.paymentMethods,
    queryFn: async () => {
      const { data } = await api.get('/payments/methods');
      return data?.methods ?? data ?? [];
    },
    staleTime: STALE.long,
    ...options,
  });
}

export function useCreateCheckoutSession() {
  return useMutation({
    mutationFn: async (payload) => (await api.post('/checkout/session', payload)).data,
  });
}

export function useCompleteCheckout() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (payload) => (await api.post('/checkout/complete', payload)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.cart });
      qc.invalidateQueries({ queryKey: ['orders'] });
    },
  });
}

export function useOrders(params = {}, options = {}) {
  const query = compactParams({ limit: 10, ...params });
  return useQuery({
    queryKey: qk.orders(query),
    queryFn: async () => {
      const { data, meta } = await api.get('/orders', { params: query });
      return { items: data?.orders ?? data ?? [], meta };
    },
    placeholderData: keepPreviousData,
    staleTime: STALE.short,
    ...options,
  });
}

export function useOrder(id, options = {}) {
  return useQuery({
    queryKey: qk.order(id),
    queryFn: async () => {
      const { data } = await api.get(`/orders/${id}`);
      return data?.order ?? data;
    },
    enabled: Boolean(id),
    staleTime: STALE.short,
    ...options,
  });
}

export function useCancelOrder() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id) => (await api.post(`/orders/${id}/cancel`)).data,
    onSuccess: (_data, id) => {
      qc.invalidateQueries({ queryKey: qk.order(id) });
      qc.invalidateQueries({ queryKey: ['orders', 'list'] });
    },
  });
}

export function useTrackOrder(orderNumber, email, options = {}) {
  return useQuery({
    queryKey: ['orders', 'track', orderNumber, email],
    queryFn: async () => {
      const { data } = await api.get(`/orders/track/${orderNumber}`, { params: { email } });
      return data?.order ?? data;
    },
    enabled: Boolean(orderNumber),
    retry: false,
    ...options,
  });
}

/* ------------------------------------------------------------------ */
/* Content / CMS                                                       */
/* ------------------------------------------------------------------ */

export function useContentPage(key, options = {}) {
  return useQuery({
    queryKey: qk.page(key),
    queryFn: async () => {
      const { data } = await api.get(`/content/pages/${key}`);
      return data?.page ?? data;
    },
    enabled: Boolean(key),
    staleTime: STALE.long,
    retry: 1,
    ...options,
  });
}

export function useStoreSettings(options = {}) {
  return useQuery({
    queryKey: qk.settings,
    queryFn: async () => {
      const { data } = await api.get('/content/settings');
      return data?.settings ?? data;
    },
    staleTime: STALE.long,
    retry: 1,
    ...options,
  });
}

export function useFaqs(options = {}) {
  return useQuery({
    queryKey: qk.faqs,
    queryFn: async () => {
      const { data } = await api.get('/content/faqs');
      return data?.faqs ?? data ?? [];
    },
    staleTime: STALE.long,
    retry: 1,
    ...options,
  });
}

export function useSubmitContact() {
  return useMutation({
    mutationFn: async (payload) => (await api.post('/content/contact', payload)).data,
  });
}
