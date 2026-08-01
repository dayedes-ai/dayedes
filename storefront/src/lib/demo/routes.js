/**
 * The demo route table.
 *
 * One entry per endpoint the storefront actually calls (`src/lib/queries.js`),
 * with paths written exactly as they appear in `docs/API_CONTRACT.md`. Handlers
 * return either a bare payload or `{ data, meta }` when the endpoint is
 * paginated; the adapter wraps both in the `{ success, data, meta }` envelope.
 *
 * Order matters: literal segments are declared before their `:param`
 * neighbours, so `/products/search/suggest` never gets eaten by
 * `/products/:idOrSlug`.
 */

import * as store from './store';

const ok = (data, meta) => (meta ? { data, meta } : { data });

export const routes = [
  /* ---------------- Auth ---------------- */
  {
    method: 'GET',
    path: '/auth/me',
    handler: () => ok({ user: store.currentUser() }),
  },
  {
    method: 'PATCH',
    path: '/auth/me',
    handler: ({ body }) => ok({ user: store.updateProfile(body) }),
  },
  {
    method: 'POST',
    path: '/auth/login',
    handler: ({ body }) =>
      ok({
        user: store.login(body),
        accessToken: 'demo.access.token',
        refreshToken: 'demo.refresh.token',
      }),
  },
  {
    method: 'POST',
    path: '/auth/register',
    handler: ({ body }) =>
      ok({
        user: store.register(body),
        message:
          'Thank you — your request is with the client team. We review every application, usually within one business day.',
      }),
  },
  {
    method: 'POST',
    path: '/auth/logout',
    handler: () => ok({ message: 'Signed out.' }),
  },
  {
    method: 'POST',
    path: '/auth/forgot-password',
    handler: () => ok({ message: 'If that address is registered, a reset link is on its way.' }),
  },
  {
    method: 'POST',
    path: '/auth/reset-password',
    handler: () => ok({ message: 'Your password has been updated. Please sign in.' }),
  },
  {
    method: 'POST',
    path: '/auth/change-password',
    handler: ({ body }) => {
      if (!body?.currentPassword) {
        store.fail('VALIDATION_ERROR', 'Enter your current password.', [
          { field: 'currentPassword', message: 'Enter your current password.' },
        ]);
      }
      return ok({
        message: 'Password updated.',
        accessToken: 'demo.access.token',
        refreshToken: 'demo.refresh.token',
      });
    },
  },

  /* ---------------- Addresses ---------------- */
  {
    method: 'GET',
    path: '/auth/addresses',
    handler: () => ok({ addresses: store.addressList() }),
  },
  {
    method: 'POST',
    path: '/auth/addresses',
    handler: ({ body }) => ok({ addresses: store.createAddress(body) }),
  },
  {
    method: 'POST',
    path: '/auth/addresses/:id/default',
    handler: ({ params }) => ok({ addresses: store.setDefaultAddress(params.id) }),
  },
  {
    method: 'PATCH',
    path: '/auth/addresses/:id',
    handler: ({ params, body }) => ok({ addresses: store.updateAddress(params.id, body) }),
  },
  {
    method: 'DELETE',
    path: '/auth/addresses/:id',
    handler: ({ params }) => ok({ addresses: store.deleteAddress(params.id) }),
  },

  /* ---------------- Catalogue ---------------- */
  {
    method: 'GET',
    path: '/products',
    handler: ({ query }) => {
      const { items, meta } = store.listProducts(query);
      return ok(items, meta);
    },
  },
  {
    method: 'GET',
    path: '/products/search/suggest',
    handler: ({ query }) => ok(store.suggest(query.q)),
  },
  {
    method: 'GET',
    path: '/products/:idOrSlug/related',
    handler: ({ params }) => {
      const product = store.findProduct(params.idOrSlug);
      if (!product) store.fail('NOT_FOUND', 'That piece is no longer available.');
      return ok(store.relatedProducts(product, 4));
    },
  },
  {
    method: 'GET',
    path: '/products/:idOrSlug',
    handler: ({ params }) => {
      const product = store.findProduct(params.idOrSlug);
      if (!product) store.fail('NOT_FOUND', 'That piece is no longer available.');
      return ok({
        ...store.serializeProduct(product),
        related: store.relatedProducts(product, 4),
      });
    },
  },
  {
    method: 'GET',
    path: '/categories',
    handler: () => ok(store.categoryTree()),
  },
  {
    method: 'GET',
    path: '/collections',
    handler: () => ok(store.collectionList()),
  },
  {
    method: 'GET',
    path: '/collections/:slug',
    handler: ({ params, query }) => {
      const collection = store.collectionList().find((row) => row.slug === params.slug);
      if (!collection) store.fail('NOT_FOUND', 'That collection does not exist.');
      const { items, meta } = store.listProducts({ ...query, collection: collection.slug });
      return ok({ collection, products: items }, meta);
    },
  },

  /* ---------------- Cart ---------------- */
  {
    method: 'GET',
    path: '/cart',
    handler: () => ok(store.cartPayload()),
  },
  {
    method: 'DELETE',
    path: '/cart',
    handler: () => ok(store.clearCart()),
  },
  {
    method: 'POST',
    path: '/cart/items',
    handler: ({ body }) => ok(store.addCartItem(body ?? {})),
  },
  {
    method: 'PATCH',
    path: '/cart/items/:itemId',
    handler: ({ params, body }) => ok(store.updateCartItem(params.itemId, body?.quantity)),
  },
  {
    method: 'DELETE',
    path: '/cart/items/:itemId',
    handler: ({ params }) => ok(store.removeCartItem(params.itemId)),
  },
  {
    method: 'POST',
    path: '/cart/discount',
    handler: ({ body }) => ok(store.applyDiscount(body?.code)),
  },
  {
    method: 'DELETE',
    path: '/cart/discount',
    handler: () => ok(store.removeDiscount()),
  },
  {
    method: 'POST',
    path: '/cart/shipping-address',
    handler: ({ body }) => ok(store.setCartShippingAddress(body ?? {})),
  },
  {
    method: 'GET',
    path: '/cart/shipping-options',
    handler: () => ok(store.shippingOptionsPayload()),
  },
  {
    method: 'POST',
    path: '/cart/shipping-method',
    handler: ({ body }) => ok(store.setShippingMethod(body?.optionId)),
  },

  /* ---------------- Checkout, payments, orders ---------------- */
  {
    method: 'GET',
    path: '/payments/methods',
    handler: () => ok(store.paymentMethods()),
  },
  {
    method: 'POST',
    path: '/checkout/session',
    handler: ({ body }) => ok(store.createCheckoutSession(body ?? {})),
  },
  {
    method: 'POST',
    path: '/checkout/complete',
    handler: ({ body }) => {
      const { order, lowStock } = store.completeCheckout(body ?? {});
      return { data: { order, lowStock }, status: 201 };
    },
  },
  {
    method: 'GET',
    path: '/orders',
    handler: ({ query }) => {
      const { items, meta } = store.listOrders(query);
      return ok(items, meta);
    },
  },
  {
    method: 'GET',
    path: '/orders/track/:orderNumber',
    handler: ({ params, query }) => ok(store.trackOrder(params.orderNumber, query.email)),
  },
  {
    method: 'GET',
    path: '/orders/:id',
    handler: ({ params }) => {
      const order = store.findOrder(params.id);
      if (!order || order.userId !== store.currentUser().id) {
        store.fail('NOT_FOUND', 'We could not find that order.');
      }
      return ok(order);
    },
  },
  {
    method: 'POST',
    path: '/orders/:id/cancel',
    handler: ({ params }) => ok(store.cancelOrder(params.id)),
  },

  /* ---------------- Content / CMS ---------------- */
  {
    method: 'GET',
    path: '/content/settings',
    handler: () => ok(store.storeSettings()),
  },
  {
    method: 'GET',
    path: '/content/faqs',
    handler: () => ok(store.faqList()),
  },
  {
    method: 'GET',
    path: '/content/pages/:key',
    handler: ({ params }) => ok(store.contentPage(params.key)),
  },
  {
    method: 'POST',
    path: '/content/contact',
    handler: ({ body }) => {
      const email = String(body?.email ?? '').trim();
      if (!email.includes('@')) {
        store.fail('VALIDATION_ERROR', 'Enter a valid email address.', [
          { field: 'email', message: 'Enter a valid email address.' },
        ]);
      }
      return { data: store.submitContact(body ?? {}), status: 201 };
    },
  },

  /* ---------------- Health ---------------- */
  {
    method: 'GET',
    path: '/health',
    handler: () =>
      ok({
        status: 'ok',
        db: 'demo',
        s3: 'disabled',
        razorpay: 'disabled',
        uptime: Math.round(performance.now() / 1000),
        version: 'demo',
      }),
  },
];

/* ------------------------------------------------------------------ */
/* Matching                                                            */
/* ------------------------------------------------------------------ */

const escapeSegment = (segment) => segment.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

function compile(path) {
  const keys = [];
  const pattern = path
    .split('/')
    .filter(Boolean)
    .map((segment) => {
      if (segment.startsWith(':')) {
        keys.push(segment.slice(1));
        return '([^/]+)';
      }
      return escapeSegment(segment);
    })
    .join('/');
  return { keys, regex: new RegExp(`^/${pattern}/?$`) };
}

const COMPILED = routes.map((route) => ({ ...route, ...compile(route.path) }));

/** First route whose method and path pattern match, with `:param` captured. */
export function matchRoute(method, path) {
  const verb = String(method || 'GET').toUpperCase();
  for (const route of COMPILED) {
    if (route.method !== verb) continue;
    const found = route.regex.exec(path);
    if (!found) continue;
    const params = {};
    route.keys.forEach((key, index) => {
      params[key] = decodeURIComponent(found[index + 1]);
    });
    return { route, params };
  }
  return null;
}

export default routes;
