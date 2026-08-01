# Dayedes — API Contract (v1)

**Single source of truth.** Server implements exactly this. Storefront and Admin consume exactly this.
Base URL: `${VITE_API_URL}` → default `http://localhost:5000`
All routes below are prefixed with `/api`.

---

## 0. Conventions

### Response envelope
Success:
```json
{ "success": true, "data": <payload>, "meta": { "page":1, "limit":20, "total":57, "pages":3 } }
```
`meta` present only on paginated list endpoints.

Error:
```json
{ "success": false, "error": { "code": "VALIDATION_ERROR", "message": "Human readable", "details": [{ "field":"email", "message":"Invalid email" }] } }
```

### Error codes
`VALIDATION_ERROR` (400) · `UNAUTHENTICATED` (401) · `PENDING_APPROVAL` (403) · `REJECTED` (403) ·
`FORBIDDEN` (403) · `NOT_FOUND` (404) · `CONFLICT` (409) · `RATE_LIMITED` (429) · `SERVER_ERROR` (500)

### Auth
- JWT access token, 15 min, returned in JSON body as `accessToken`.
- Refresh token, 30 days, httpOnly cookie `dyd_rt` (also returned in body for non-browser clients).
- Client sends `Authorization: Bearer <accessToken>`.
- `POST /api/auth/refresh` rotates.

### Roles
`customer` · `staff` · `admin` · `superadmin`
Admin app requires role ∈ {staff, admin, superadmin}. Granular permissions on `user.permissions[]`
(e.g. `products.write`, `orders.write`, `customers.approve`, `content.write`, `reports.read`, `settings.write`).
`admin`/`superadmin` implicitly hold all permissions.

### Customer approval gate (IMPORTANT)
The storefront is **fully gated**. A registered customer has `status`:
- `pending` — awaiting admin review. Login succeeds but returns `PENDING_APPROVAL` on any catalog route.
- `approved` — full storefront access.
- `rejected` / `suspended` — blocked, message shown.

Middleware `requireApprovedCustomer` guards every storefront catalog/cart/order route.

### IDs
Mongo ObjectId strings. Products also carry a unique `slug` and `handle`-style URLs.

### Money
Integer **paise** (INR minor units) in the field `amount`/`price` + `currency: "INR"`.
Never floats. Helper `formatMoney(paise)` on both clients.

---

## 1. Auth & Account — `/api/auth`

| Method | Path | Auth | Body / Notes |
|---|---|---|---|
| POST | `/register` | – | `{ firstName, lastName, email, password, phone?, company?, reason? }` → creates `customer` with `status:"pending"`. Returns `{ user, message }`, **no tokens**. |
| POST | `/login` | – | `{ email, password }` → `{ user, accessToken, refreshToken }`. Works for any status; client routes by `user.status`. |
| POST | `/refresh` | cookie/body | `{ refreshToken? }` → `{ accessToken, refreshToken }` |
| POST | `/logout` | Bearer | revokes refresh token |
| GET | `/me` | Bearer | `{ user }` |
| PATCH | `/me` | Bearer | `{ firstName?, lastName?, phone?, defaultAddress? }` |
| POST | `/forgot-password` | – | `{ email }` → always 200 |
| POST | `/reset-password` | – | `{ token, password }` |
| POST | `/change-password` | Bearer | `{ currentPassword, newPassword }` |

**User object**
```json
{ "id":"...", "firstName":"","lastName":"","email":"","phone":"","company":"",
  "role":"customer","status":"pending","permissions":[],
  "addresses":[], "defaultAddressId":null,
  "approvedAt":null,"rejectionReason":null,"createdAt":"","lastLoginAt":"" }
```

### Addresses — `/api/auth/addresses`
`GET` list · `POST` create · `PATCH /:id` · `DELETE /:id` · `POST /:id/default`
Address: `{ id, label, firstName, lastName, line1, line2, city, state, postalCode, country:"IN", phone, isDefault }`

---

## 2. Catalog — `/api/products` (requires approved customer; admin bypasses)

| Method | Path | Notes |
|---|---|---|
| GET | `/` | Query: `q, category, collection, size, color, minPrice, maxPrice, tags, sort, page, limit, status` — `sort` ∈ `newest,price_asc,price_desc,name_asc,popular`. Returns paginated `Product[]` + `meta.facets`. |
| GET | `/:idOrSlug` | Full product w/ variants + related |
| GET | `/:idOrSlug/related` | 4 items |
| GET | `/search/suggest?q=` | `{ products:[{id,slug,title,thumbnail,price}], categories:[], collections:[] }` — typeahead, max 8 |

**Facets** returned as `meta.facets = { categories:[{value,label,count}], sizes:[], colors:[], priceRange:{min,max} }`

**Product object**
```json
{
  "id":"", "slug":"silk-column-dress", "title":"", "subtitle":"", "description":"",
  "status":"published|draft|archived",
  "category":{ "id":"","name":"","slug":"" },
  "collections":[{ "id":"","name":"","slug":"" }],
  "images":[{ "id":"","url":"","alt":"","position":0,"isPrimary":true }],
  "thumbnail":"https://...",
  "priceRange":{ "min":1249900, "max":1249900 }, "currency":"INR",
  "compareAtPrice": 1499900,
  "options":[{ "name":"Size","values":["XS","S","M","L","XL"] },
             { "name":"Colour","values":["Indigo","Sage"] }],
  "variants":[{
     "id":"","sku":"DYD-SCD-IND-S","title":"Indigo / S",
     "options":{ "Size":"S","Colour":"Indigo" },
     "price":1249900,"compareAtPrice":1499900,
     "inventoryQuantity":12,"allowBackorder":false,
     "weightGrams":420,"barcode":"","image":null }],
  "material":"","careInstructions":"","fitNotes":"","sizeGuideKey":"womens-apparel",
  "tags":["ss26","limited"], "isFeatured":true, "isNewArrival":true,
  "rating":{ "average":4.6,"count":23 },
  "seo":{ "title":"","description":"" },
  "createdAt":"","updatedAt":""
}
```

### Categories & Collections
`GET /api/categories` → tree (`{id,name,slug,parentId,children[],productCount,image}`)
`GET /api/collections` · `GET /api/collections/:slug`

---

## 3. Cart — `/api/cart` (approved customer)

Cart is server-persisted per user; anonymous carts keyed by `x-cart-id` header are supported but
unreachable in the gated storefront.

| Method | Path | Body |
|---|---|---|
| GET | `/` | – |
| POST | `/items` | `{ variantId, quantity }` |
| PATCH | `/items/:itemId` | `{ quantity }` (0 removes) |
| DELETE | `/items/:itemId` | – |
| DELETE | `/` | clear |
| POST | `/discount` | `{ code }` |
| DELETE | `/discount` | – |
| POST | `/shipping-address` | Address payload |
| GET | `/shipping-options` | `[{ id, name, description, amount, estimatedDays }]` |
| POST | `/shipping-method` | `{ optionId }` |

**Cart object**
```json
{ "id":"","items":[{ "id":"","productId":"","variantId":"","title":"","variantTitle":"",
    "slug":"","thumbnail":"","unitPrice":1249900,"quantity":2,"lineTotal":2499800,
    "inventoryQuantity":12 }],
  "subtotal":2499800,"discountTotal":0,"shippingTotal":0,"taxTotal":449964,"total":2949764,
  "currency":"INR","discount":null,"shippingAddress":null,"shippingMethod":null,
  "itemCount":2 }
```

---

## 4. Checkout & Orders — `/api/orders` (approved customer)

| Method | Path | Notes |
|---|---|---|
| POST | `/api/checkout/session` | `{ email, shippingAddress, billingAddress?, shippingOptionId, notes? }` → validates stock, freezes totals, returns `{ checkoutId, cart, totals }` |
| POST | `/api/checkout/complete` | `{ checkoutId, paymentMethod:"cod"\|"razorpay", razorpay?:{ orderId, paymentId, signature } }` → creates Order, decrements inventory. Returns `{ order }` |
| GET | `/api/orders` | customer's orders, paginated |
| GET | `/api/orders/:id` | own order |
| POST | `/api/orders/:id/cancel` | allowed while `status ∈ {pending, confirmed}` |
| GET | `/api/orders/track/:orderNumber?email=` | public-ish lookup |

**Order object**
```json
{ "id":"","orderNumber":"DYD-100042","userId":"","email":"",
  "items":[{ "productId":"","variantId":"","title":"","variantTitle":"","sku":"",
             "thumbnail":"","unitPrice":0,"quantity":1,"lineTotal":0 }],
  "subtotal":0,"discountTotal":0,"shippingTotal":0,"taxTotal":0,"total":0,"currency":"INR",
  "status":"pending|confirmed|processing|shipped|delivered|cancelled|refunded",
  "paymentStatus":"unpaid|authorized|paid|refunded|partially_refunded|failed",
  "fulfillmentStatus":"unfulfilled|partially_fulfilled|fulfilled|returned",
  "paymentMethod":"cod|razorpay","payment":{ "provider":"","orderId":"","paymentId":"","signature":"" },
  "shippingAddress":{},"billingAddress":{},
  "shippingMethod":{ "id":"","name":"","amount":0 },
  "trackingNumber":null,"trackingUrl":null,"carrier":null,
  "notes":"","timeline":[{ "at":"","type":"","message":"","by":"" }],
  "placedAt":"","createdAt":"","updatedAt":"" }
```

### Razorpay (stubbed — wire keys later)
| Method | Path | Behaviour now |
|---|---|---|
| POST | `/api/payments/razorpay/order` | `{ checkoutId }` → if `RAZORPAY_KEY_ID` unset returns `{ stub:true, message }` (501-style flagged 200) else creates real RP order |
| POST | `/api/payments/razorpay/verify` | `{ razorpay_order_id, razorpay_payment_id, razorpay_signature }` → HMAC-SHA256 verify (implemented, no-ops without secret) |
| POST | `/api/payments/razorpay/webhook` | raw-body signature check, updates order payment status |
| GET | `/api/payments/methods` | `[{ id:"cod", enabled:true }, { id:"razorpay", enabled:false }]` |

All Razorpay handlers live in `server/src/services/razorpay.service.js` behind a single
`isRazorpayEnabled()` flag so enabling = adding env keys only.

---

## 5. Content / CMS — `/api/content`

Strapi-lite. Singleton documents keyed by `key`.

| Method | Path | Auth | Notes |
|---|---|---|---|
| GET | `/pages/:key` | public | keys: `home`, `about`, `faq`, `contact`, `shipping-info`, `privacy-policy`, `terms-conditions`, `returns`, `size-guide` |
| GET | `/pages` | staff | list all |
| PUT | `/pages/:key` | `content.write` | `{ title, sections?, body?, seo?, published }` |
| GET | `/settings` | public | store settings (below) |
| PUT | `/settings` | `settings.write` | |
| GET | `/faqs` | public | `[{ id, category, question, answer, position }]` |
| POST/PATCH/DELETE | `/faqs/:id?` | `content.write` | |
| POST | `/contact` | approved customer or public | `{ name, email, subject, message, orderNumber? }` → stores `ContactMessage` |
| GET | `/contact-messages` | staff | paginated, `status: new/read/resolved` |
| PATCH | `/contact-messages/:id` | staff | `{ status, internalNote }` |

**Store settings** (drives footer/copyright/legal text — editable in admin)
```json
{ "storeName":"Dayedes","tagline":"","logoUrl":"/logo-dayedes.png",
  "supportEmail":"","supportPhone":"","addressLines":[],
  "copyrightText":"© 2026 Dayedes. All rights reserved.",
  "legalEntityName":"","gstin":"","cin":"",
  "socials":{ "instagram":"","facebook":"","pinterest":"","linkedin":"" },
  "footerColumns":[{ "heading":"", "links":[{ "label":"", "href":"" }] }],
  "announcementBar":{ "enabled":true,"text":"","href":"" },
  "currency":"INR","taxRatePercent":18,
  "freeShippingThreshold":500000,
  "registrationApprovalRequired":true,
  "registrationPendingMessage":"" }
```

`GET /api/content/pages/:key` shape for section-based pages:
```json
{ "key":"home","title":"","published":true,
  "sections":[{ "id":"","type":"hero|banner|featured-products|editorial|split|quote|logos|newsletter|richtext|faq-list|contact-form",
                "position":0,"visible":true,"data":{ } }],
  "seo":{ "title":"","description":"" },"updatedAt":"" }
```

---

## 6. Admin — `/api/admin` (staff+)

### Dashboard
`GET /dashboard?range=7d|30d|90d|12m` →
```json
{ "kpis":{ "revenue":{"value":0,"deltaPct":0}, "orders":{...}, "aov":{...},
           "newCustomers":{...}, "pendingApprovals":0, "lowStock":0 },
  "revenueSeries":[{ "date":"2026-07-01","revenue":0,"orders":0 }],
  "topProducts":[{ "id":"","title":"","thumbnail":"","unitsSold":0,"revenue":0 }],
  "recentOrders":[Order],
  "statusBreakdown":[{ "status":"","count":0 }] }
```

### Products
`GET /products` (filters: `q,status,category,collection,lowStock,page,limit,sort`)
`POST /products` · `GET /products/:id` · `PATCH /products/:id` · `DELETE /products/:id`
`POST /products/bulk` → `{ action:"publish"|"unpublish"|"archive"|"delete"|"assign-category", ids:[], payload?:{} }`
`POST /products/:id/variants` · `PATCH /products/:id/variants/:variantId` · `DELETE /products/:id/variants/:variantId`
`PATCH /products/:id/images/reorder` → `{ imageIds:[] }`  ← drag & drop ordering
`DELETE /products/:id/images/:imageId`
`POST /products/:id/duplicate`

### Inventory
`GET /inventory` → variant-level rows `{ variantId, productId, sku, productTitle, variantTitle, thumbnail, inventoryQuantity, reserved, incoming, lowStockThreshold, status }`
`PATCH /inventory/:variantId` → `{ inventoryQuantity, lowStockThreshold?, allowBackorder? }`
`POST /inventory/adjust` → `{ adjustments:[{ variantId, delta, reason }] }`

### Bulk import/export
| Method | Path | Notes |
|---|---|---|
| GET | `/import/template?type=products\|inventory` | CSV download |
| POST | `/import/preview` | multipart `file`, field `type` → `{ importId, type, totalRows, columns, mapping, sample:[], errors:[{row,field,message}], summary:{create,update,skip,error} }` **dry run, nothing written** |
| POST | `/import/commit` | `{ importId, mapping? }` → `{ created, updated, skipped, failed, errors[] }` |
| GET | `/import/jobs` | history `[{ id, type, filename, status, totals, createdBy, createdAt }]` |
| GET | `/export?type=products\|inventory\|orders\|customers&format=csv` | streams CSV |

CSV columns for `products`:
`handle,title,subtitle,description,category,collections,status,tags,material,care_instructions,fit_notes,option1_name,option1_value,option2_name,option2_value,sku,price,compare_at_price,inventory_quantity,low_stock_threshold,weight_grams,barcode,image_urls,seo_title,seo_description`
(Shopify-style: repeat `handle` rows to add variants; first row of a handle carries product-level fields.)

CSV columns for `inventory`: `sku,inventory_quantity,low_stock_threshold,allow_backorder`

### Uploads (S3)
| Method | Path | Notes |
|---|---|---|
| POST | `/uploads/presign` | `{ files:[{ filename, contentType, size }], folder:"products" }` → `[{ key, uploadUrl, publicUrl, fields? }]` (PUT presigned) |
| POST | `/uploads/direct` | multipart fallback when S3 not configured → writes to `server/uploads/` and serves at `/static/...` |
| DELETE | `/uploads` | `{ key }` |
| GET | `/uploads/media` | media library, paginated `{ key, url, filename, size, contentType, createdAt }` |

Guardrails: max 10 MB/file, `image/jpeg|png|webp|avif`, max 20 files per request.

### Orders
`GET /orders` (filters `q,status,paymentStatus,fulfillmentStatus,from,to,minTotal,maxTotal`)
`GET /orders/:id` · `PATCH /orders/:id/status` `{ status, note? }`
`PATCH /orders/:id/fulfillment` `{ fulfillmentStatus, trackingNumber?, carrier?, trackingUrl? }`
`POST /orders/:id/refund` `{ amount, reason }` · `POST /orders/:id/note` `{ message }`
`GET /orders/:id/invoice` → PDF-ready JSON

### Customers & approvals
`GET /customers` (`status,q,page,limit`)
`GET /customers/:id` → profile + order history + LTV
`POST /customers/:id/approve` `{ note? }` · `POST /customers/:id/reject` `{ reason }`
`POST /customers/:id/suspend` · `POST /customers/:id/reinstate`
`POST /customers/bulk-approve` `{ ids:[] }`
`PATCH /customers/:id` `{ tags, internalNotes, customerGroup }`

### Discounts
`GET/POST/PATCH/DELETE /discounts` — `{ code, type:"percentage"|"fixed"|"free_shipping", value, minSubtotal, startsAt, endsAt, usageLimit, usageCount, perCustomerLimit, appliesTo:{ type:"all"|"products"|"categories", ids:[] }, isActive }`

### Users & roles (superadmin/admin)
`GET/POST/PATCH/DELETE /users` — staff accounts, `{ role, permissions[] }`
`GET /roles` → available permission keys

### Reports
`GET /reports/:report` with `?from&to&groupBy=day|week|month&format=json|csv`
Reports: `sales`, `products`, `inventory`, `customers`, `discounts`, `taxes`, `abandoned-carts`, `low-stock`, `approvals`
Response: `{ report, range, groupBy, columns:[{key,label,type}], rows:[], totals:{}, series:[] }`
`GET /reports` → list of available report definitions (drives the modular reports UI)

### Activity log
`GET /activity` → `[{ id, actor:{id,name}, action, entity, entityId, changes, at }]`

---

## 7. Health
`GET /api/health` → `{ status:"ok", db:"connected", s3:"configured|disabled", razorpay:"configured|disabled", uptime, version }`

---

## 8. Frontend routes

### Storefront (`storefront`)
Public: `/login` `/register` `/register/pending` `/forgot-password` `/reset-password` `/privacy-policy` `/terms-conditions`
Gated (approved only): `/` `/about` `/faq` `/contact` `/shipping-info` `/shop` `/shop/:categorySlug`
`/collections/:slug` `/product/:slug` `/search` `/cart` `/checkout` `/checkout/success/:orderNumber`
`/account` `/account/orders` `/account/orders/:id` `/account/addresses` `/wishlist`

### Admin (`admin`)
`/login` · `/` dashboard · `/products` `/products/new` `/products/:id` · `/inventory` · `/import`
`/media` · `/orders` `/orders/:id` · `/customers` `/customers/:id` `/approvals` · `/discounts`
`/content` `/content/:key` `/faqs` `/messages` · `/reports` `/reports/:report` · `/settings`
`/users` · `/activity`

---

## 9. Env vars

**server/.env**
```
NODE_ENV=development
PORT=5000
MONGODB_URI=mongodb+srv://...
JWT_ACCESS_SECRET=
JWT_REFRESH_SECRET=
JWT_ACCESS_EXPIRES=15m
JWT_REFRESH_EXPIRES=30d
CORS_ORIGINS=http://localhost:5173,http://localhost:5174
STOREFRONT_URL=http://localhost:5173
ADMIN_URL=http://localhost:5174
AWS_REGION=ap-south-1
AWS_ACCESS_KEY_ID=
AWS_SECRET_ACCESS_KEY=
S3_BUCKET=dayedes-media
S3_PUBLIC_BASE_URL=
RAZORPAY_KEY_ID=
RAZORPAY_KEY_SECRET=
RAZORPAY_WEBHOOK_SECRET=
SMTP_HOST= SMTP_PORT= SMTP_USER= SMTP_PASS= MAIL_FROM=
SEED_ADMIN_EMAIL=admin@dayedes.com
SEED_ADMIN_PASSWORD=Dayedes@2026
```

**storefront/.env** → `VITE_API_URL=http://localhost:5000`
**admin/.env** → `VITE_API_URL=http://localhost:5000`
