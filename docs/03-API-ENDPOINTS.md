# RESILIENT E-COMMERCE - API ENDPOINT MAPPING

**Date:** October 29, 2025  
**Phase:** 0 - Planning  
**Base URL:** `https://api.resilientclothing.com` (prod) | `http://localhost:8787` (dev)

---

## API Response Format

### Success Response
```typescript
{
  success: true,
  data: { ... }
}
```

### Error Response
```typescript
{
  success: false,
  error: {
    code: string;      // "VALIDATION_ERROR", "UNAUTHORIZED", etc.
    message: string;   // User-friendly message
    details?: any;     // Optional validation details
  }
}
```

### HTTP Status Codes
- **200:** Success
- **201:** Created
- **400:** Bad Request (validation error)
- **401:** Unauthorized (invalid/missing token)
- **403:** Forbidden (insufficient permissions)
- **404:** Not Found
- **409:** Conflict (duplicate, out of stock)
- **500:** Internal Server Error

---

## Authentication Endpoints

### POST /api/auth/register
**Auth:** None  
**Description:** Register new customer account

**Request Body:**
```typescript
{
  email: string;        // Valid email format
  password: string;     // Min 8 chars, 1 uppercase, 1 number
  firstName: string;    // Max 50 chars
  lastName: string;     // Max 50 chars
}
```

**Response (201):**
```typescript
{
  success: true,
  data: {
    user: {
      id: string;
      email: string;
      firstName: string;
      lastName: string;
      role: "customer";
    };
    accessToken: string;  // JWT, 7 days expiry
  }
}
```

**Errors:**
- 400: Validation error (weak password, invalid email)
- 409: Email already exists

---

### POST /api/auth/login
**Auth:** None  
**Description:** Login with email and password

**Request Body:**
```typescript
{
  email: string;
  password: string;
}
```

**Response (200):**
```typescript
{
  success: true,
  data: {
    user: {
      id: string;
      email: string;
      firstName: string;
      lastName: string;
      role: "customer" | "manager" | "super_admin";
    };
    accessToken: string;
  }
}
```

**Sets Cookie:**
```
refresh_token=<token>; HttpOnly; Secure; SameSite=Strict; Max-Age=2592000
```

**Errors:**
- 401: Invalid email or password
- 403: Account is locked

---

### POST /api/auth/refresh
**Auth:** Refresh token (httpOnly cookie)  
**Description:** Get new access token

**Response (200):**
```typescript
{
  success: true,
  data: {
    accessToken: string;
  }
}
```

**Errors:**
- 401: Invalid or expired refresh token

---

### POST /api/auth/logout
**Auth:** JWT (Authorization: Bearer <token>)  
**Description:** Logout and invalidate refresh token

**Response (200):**
```typescript
{
  success: true
}
```

**Action:** Deletes refresh token from DB and clears cookie

---

### GET /api/auth/verify
**Auth:** JWT  
**Description:** Verify token and get current user

**Response (200):**
```typescript
{
  success: true,
  data: {
    user: {
      id: string;
      email: string;
      firstName: string;
      lastName: string;
      role: string;
    }
  }
}
```

**Errors:**
- 401: Invalid or expired token

---

## Product Endpoints

### GET /api/products
**Auth:** None  
**Description:** Get paginated product list

**Query Parameters:**
```typescript
{
  category?: string;      // "ESSENTIALS", "TOPS", "BOTTOMS", "OUTERWEAR"
  inStock?: boolean;      // true = only in stock
  search?: string;        // Search in name/description
  limit?: number;         // Default 20, max 100
  offset?: number;        // Default 0
  sortBy?: string;        // "created_at", "price", "name"
  sortOrder?: string;     // "asc", "desc"
}
```

**Response (200):**
```typescript
{
  success: true,
  data: {
    products: Array<{
      id: string;
      name: string;
      description: string;
      price: number;
      category: string;
      stockQuantity: number;
      images: string[];
      features: string[];
      inStock: boolean;
      createdAt: string;
    }>;
    total: number;
    limit: number;
    offset: number;
  }
}
```

---

### GET /api/products/:id
**Auth:** None  
**Description:** Get single product with reviews

**Response (200):**
```typescript
{
  success: true,
  data: {
    product: {
      id: string;
      name: string;
      description: string;
      price: number;
      category: string;
      stockQuantity: number;
      images: string[];
      features: string[];
      inStock: boolean;
      createdAt: string;
      updatedAt: string;
    };
    avgRating: number;      // 0-5, null if no reviews
    reviewCount: number;
  }
}
```

**Errors:**
- 404: Product not found

---

### POST /api/products
**Auth:** Manager+  
**Description:** Create new product

**Request Body:**
```typescript
{
  name: string;              // Max 200 chars
  description: string;       // Max 2000 chars
  price: number;             // > 0
  category: string;          // Valid category
  stockQuantity: number;     // >= 0
  images: string[];          // Array of R2 URLs, min 1
  features: string[];        // Array of feature strings
}
```

**Response (201):**
```typescript
{
  success: true,
  data: {
    product: { ... }
  }
}
```

**Errors:**
- 400: Validation error
- 403: Insufficient permissions

---

### PUT /api/products/:id
**Auth:** Manager+  
**Description:** Update product

**Request Body:** Partial<Product>

**Response (200):**
```typescript
{
  success: true,
  data: {
    product: { ... }
  }
}
```

**Errors:**
- 400: Validation error
- 403: Insufficient permissions
- 404: Product not found

---

### DELETE /api/products/:id
**Auth:** Manager+  
**Description:** Soft delete product

**Response (200):**
```typescript
{
  success: true
}
```

**Action:** Sets `deleted_at` timestamp

**Errors:**
- 403: Insufficient permissions
- 404: Product not found

---

## Cart Endpoints

### GET /api/cart
**Auth:** JWT or Session ID (guest)  
**Description:** Get current cart

**Response (200):**
```typescript
{
  success: true,
  data: {
    items: Array<{
      id: string;
      productId: string;
      product: {
        id: string;
        name: string;
        price: number;
        images: string[];
        inStock: boolean;
        stockQuantity: number;
      };
      quantity: number;
      size: string;
      subtotal: number;
    }>;
    subtotal: number;
    itemCount: number;
  }
}
```

---

### POST /api/cart
**Auth:** JWT or Session ID  
**Description:** Add item to cart

**Request Body:**
```typescript
{
  productId: string;
  quantity: number;         // > 0
  size: "S" | "M" | "L" | "XL";
}
```

**Response (201):**
```typescript
{
  success: true,
  data: {
    cartItem: {
      id: string;
      productId: string;
      quantity: number;
      size: string;
    }
  }
}
```

**Errors:**
- 400: Validation error
- 404: Product not found
- 409: Insufficient stock

---

### PUT /api/cart/:itemId
**Auth:** JWT or Session ID  
**Description:** Update cart item quantity

**Request Body:**
```typescript
{
  quantity: number;  // > 0
}
```

**Response (200):**
```typescript
{
  success: true,
  data: {
    cartItem: { ... }
  }
}
```

**Errors:**
- 400: Validation error
- 404: Cart item not found
- 409: Insufficient stock

---

### DELETE /api/cart/:itemId
**Auth:** JWT or Session ID  
**Description:** Remove item from cart

**Response (200):**
```typescript
{
  success: true
}
```

**Errors:**
- 404: Cart item not found

---

### POST /api/cart/merge
**Auth:** JWT (after login)  
**Description:** Merge guest cart into user cart

**Response (200):**
```typescript
{
  success: true,
  data: {
    itemCount: number;
  }
}
```

**Action:** Transfers items from session_id to user_id, handles duplicates

---

## Inventory Endpoints (Manager+)

### GET /api/inventory
**Auth:** Manager+  
**Description:** Get inventory overview

**Query Parameters:**
```typescript
{
  lowStock?: boolean;     // true = stock < 5
  category?: string;
  limit?: number;
  offset?: number;
}
```

**Response (200):**
```typescript
{
  success: true,
  data: {
    products: Array<{
      id: string;
      name: string;
      category: string;
      stockQuantity: number;
      inStock: boolean;
    }>;
    total: number;
  }
}
```

---

### PUT /api/inventory/:productId
**Auth:** Manager+  
**Description:** Adjust product stock

**Request Body:**
```typescript
{
  changeAmount: number;     // +10 or -5
  reason: "restock" | "adjustment" | "damage";
  notes?: string;           // Optional explanation
}
```

**Response (200):**
```typescript
{
  success: true,
  data: {
    product: {
      id: string;
      stockQuantity: number;
      inStock: boolean;
    };
    log: {
      id: string;
      changeAmount: number;
      previousQuantity: number;
      newQuantity: number;
      reason: string;
      timestamp: string;
    }
  }
}
```

**Errors:**
- 400: Validation error (would result in negative stock)
- 403: Insufficient permissions
- 404: Product not found

---

### GET /api/inventory/logs
**Auth:** Manager+  
**Description:** Get inventory change logs

**Query Parameters:**
```typescript
{
  productId?: string;
  limit?: number;
  offset?: number;
}
```

**Response (200):**
```typescript
{
  success: true,
  data: {
    logs: Array<{
      id: string;
      productId: string;
      productName: string;
      changeAmount: number;
      previousQuantity: number;
      newQuantity: number;
      reason: string;
      adminId: string | null;
      adminName: string | null;
      notes: string | null;
      timestamp: string;
    }>;
    total: number;
  }
}
```

---

## Checkout Endpoints

### POST /api/checkout/validate
**Auth:** JWT or Session ID  
**Description:** Validate cart and calculate totals

**Request Body:**
```typescript
{
  shippingAddress: {
    line1: string;
    line2?: string;
    city: string;
    state: string;
    zip: string;
    country: string;
  };
  phone: string;
}
```

**Response (200):**
```typescript
{
  success: true,
  data: {
    cartValid: true;
    items: Array<{ ... }>;
    subtotal: number;
    tax: number;              // Calculated based on state
    shippingCost: number;     // Flat rate or calculated
    total: number;
  }
}
```

**Errors:**
- 400: Validation error (invalid address, empty cart)
- 409: One or more items out of stock

---

### POST /api/checkout/create-payment-intent
**Auth:** JWT or Session ID  
**Description:** Create Stripe Payment Intent

**Request Body:**
```typescript
{
  shippingAddress: { ... };
  phone: string;
  customerName: string;
}
```

**Response (200):**
```typescript
{
  success: true,
  data: {
    clientSecret: string;       // For Stripe Elements
    paymentIntentId: string;
    amount: number;             // In cents
  }
}
```

**Action:** Creates Payment Intent, reserves stock temporarily (15 min)

**Errors:**
- 400: Validation error
- 409: Stock changed since validation

---

### POST /api/webhooks/stripe
**Auth:** Stripe signature verification  
**Description:** Handle Stripe webhook events

**Headers:**
```
stripe-signature: <signature>
```

**Events Handled:**
- `payment_intent.succeeded` → Create order, decrement stock, send email, clear cart
- `payment_intent.payment_failed` → Release reserved stock

**Response (200):**
```typescript
{
  received: true
}
```

**Errors:**
- 400: Invalid signature

---

## Order Endpoints

### GET /api/orders
**Auth:** JWT  
**Description:** Get user's orders

**Query Parameters:**
```typescript
{
  status?: string;
  limit?: number;
  offset?: number;
}
```

**Response (200):**
```typescript
{
  success: true,
  data: {
    orders: Array<{
      id: string;
      orderNumber: string;
      total: number;
      status: string;
      paymentStatus: string;
      createdAt: string;
      itemCount: number;
    }>;
    total: number;
  }
}
```

---

### GET /api/orders/:id
**Auth:** JWT (own order) or Manager+  
**Description:** Get order details

**Response (200):**
```typescript
{
  success: true,
  data: {
    order: {
      id: string;
      orderNumber: string;
      customerEmail: string;
      customerName: string;
      shippingAddress: { ... };
      phone: string;
      subtotal: number;
      tax: number;
      shippingCost: number;
      total: number;
      status: string;
      paymentStatus: string;
      createdAt: string;
      shippedAt: string | null;
      deliveredAt: string | null;
    };
    items: Array<{
      id: string;
      productId: string;
      productName: string;
      productPrice: number;
      quantity: number;
      size: string;
      subtotal: number;
    }>;
    statusHistory: Array<{
      status: string;
      notes: string | null;
      changedBy: string | null;
      timestamp: string;
    }>;
  }
}
```

**Errors:**
- 403: Not your order and not manager
- 404: Order not found

---

### GET /api/admin/orders
**Auth:** Manager+  
**Description:** Get all orders (admin view)

**Query Parameters:**
```typescript
{
  status?: string;
  paymentStatus?: string;
  search?: string;        // Search by order number, email, name
  limit?: number;
  offset?: number;
}
```

**Response (200):**
```typescript
{
  success: true,
  data: {
    orders: Array<{ ... }>;
    total: number;
    stats: {
      pending: number;
      processing: number;
      shipped: number;
      delivered: number;
      cancelled: number;
    };
  }
}
```

---

### PUT /api/admin/orders/:id/status
**Auth:** Manager+  
**Description:** Update order status

**Request Body:**
```typescript
{
  status: "processing" | "shipped" | "delivered" | "cancelled";
  notes?: string;
  trackingNumber?: string;  // For shipped status
}
```

**Response (200):**
```typescript
{
  success: true,
  data: {
    order: { ... }
  }
}
```

**Action:** Updates order, creates status history entry, sends email notification

**Errors:**
- 400: Invalid status transition
- 403: Insufficient permissions
- 404: Order not found

---

## Customer Endpoints

### GET /api/customer/dashboard
**Auth:** JWT  
**Description:** Get customer dashboard data

**Response (200):**
```typescript
{
  success: true,
  data: {
    user: {
      id: string;
      email: string;
      firstName: string;
      lastName: string;
    };
    orderCount: number;
    recentOrders: Array<{ ... }>;  // Last 5 orders
    wishlistCount: number;
  }
}
```

---

### PUT /api/customer/profile
**Auth:** JWT  
**Description:** Update profile

**Request Body:**
```typescript
{
  firstName?: string;
  lastName?: string;
  email?: string;
}
```

**Response (200):**
```typescript
{
  success: true,
  data: {
    user: { ... }
  }
}
```

**Errors:**
- 400: Validation error
- 409: Email already exists

---

### PUT /api/customer/password
**Auth:** JWT  
**Description:** Change password

**Request Body:**
```typescript
{
  currentPassword: string;
  newPassword: string;      // Min 8 chars, 1 uppercase, 1 number
}
```

**Response (200):**
```typescript
{
  success: true
}
```

**Errors:**
- 400: Validation error (weak new password)
- 401: Incorrect current password

---

## Review Endpoints

### GET /api/reviews/product/:productId
**Auth:** None  
**Description:** Get product reviews

**Query Parameters:**
```typescript
{
  approved?: boolean;     // Default true (public endpoint)
  limit?: number;
  offset?: number;
}
```

**Response (200):**
```typescript
{
  success: true,
  data: {
    reviews: Array<{
      id: string;
      rating: number;
      comment: string;
      userName: string;
      createdAt: string;
    }>;
    avgRating: number;
    total: number;
  }
}
```

---

### GET /api/reviews/can-review/:productId
**Auth:** JWT  
**Description:** Check if user can review product

**Response (200):**
```typescript
{
  success: true,
  data: {
    canReview: boolean;
    reason?: "not_purchased" | "already_reviewed" | "order_not_delivered";
    eligibleOrderId?: string;
  }
}
```

---

### POST /api/reviews
**Auth:** JWT  
**Description:** Submit product review

**Request Body:**
```typescript
{
  productId: string;
  orderId: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment?: string;         // Max 1000 chars
}
```

**Response (201):**
```typescript
{
  success: true,
  data: {
    review: {
      id: string;
      approved: false;      // Requires manager approval
    }
  }
}
```

**Errors:**
- 400: Validation error
- 403: Not eligible to review (not purchased or order not delivered)
- 409: Already reviewed this product

---

### PUT /api/reviews/:id
**Auth:** JWT (own review)  
**Description:** Update review

**Request Body:**
```typescript
{
  rating?: number;
  comment?: string;
}
```

**Response (200):**
```typescript
{
  success: true,
  data: {
    review: {
      id: string;
      approved: false;      // Reset to pending after edit
    }
  }
}
```

**Errors:**
- 400: Validation error
- 403: Not your review
- 404: Review not found

---

### GET /api/admin/reviews/pending
**Auth:** Manager+  
**Description:** Get pending reviews

**Query Parameters:**
```typescript
{
  limit?: number;
  offset?: number;
}
```

**Response (200):**
```typescript
{
  success: true,
  data: {
    reviews: Array<{
      id: string;
      productId: string;
      productName: string;
      userId: string;
      userName: string;
      rating: number;
      comment: string;
      createdAt: string;
    }>;
    total: number;
  }
}
```

---

### PUT /api/admin/reviews/:id/approve
**Auth:** Manager+  
**Description:** Approve or reject review

**Request Body:**
```typescript
{
  approved: boolean;
}
```

**Response (200):**
```typescript
{
  success: true,
  data: {
    review: { ... }
  }
}
```

**Errors:**
- 403: Insufficient permissions
- 404: Review not found

---

## Wishlist Endpoints

### GET /api/wishlist
**Auth:** JWT  
**Description:** Get user's wishlist

**Response (200):**
```typescript
{
  success: true,
  data: {
    items: Array<{
      id: string;
      productId: string;
      product: {
        id: string;
        name: string;
        price: number;
        images: string[];
        inStock: boolean;
      };
      createdAt: string;
    }>;
  }
}
```

---

### POST /api/wishlist
**Auth:** JWT  
**Description:** Add product to wishlist

**Request Body:**
```typescript
{
  productId: string;
}
```

**Response (201):**
```typescript
{
  success: true,
  data: {
    wishlistItem: { ... }
  }
}
```

**Errors:**
- 404: Product not found
- 409: Already in wishlist

---

### DELETE /api/wishlist/:id
**Auth:** JWT  
**Description:** Remove from wishlist

**Response (200):**
```typescript
{
  success: true
}
```

**Errors:**
- 404: Wishlist item not found

---

## Admin Endpoints (Super Admin Only)

### GET /api/admin/users
**Auth:** Super Admin  
**Description:** Get all users

**Query Parameters:**
```typescript
{
  role?: string;
  search?: string;
  limit?: number;
  offset?: number;
}
```

**Response (200):**
```typescript
{
  success: true,
  data: {
    users: Array<{
      id: string;
      email: string;
      firstName: string;
      lastName: string;
      role: string;
      isLocked: boolean;
      createdAt: string;
    }>;
    total: number;
  }
}
```

---

### PUT /api/admin/users/:id/role
**Auth:** Super Admin  
**Description:** Change user role

**Request Body:**
```typescript
{
  role: "manager" | "customer";
}
```

**Response (200):**
```typescript
{
  success: true,
  data: {
    user: { ... }
  }
}
```

**Validation:** Cannot modify super_admin or locked users

**Errors:**
- 403: Insufficient permissions
- 404: User not found
- 409: Cannot modify locked user

---

## Image Upload Endpoint

### POST /api/upload/image
**Auth:** Manager+  
**Description:** Upload product image to R2

**Request:** multipart/form-data
```typescript
{
  file: File;  // Max 5MB, JPEG/PNG/WebP only
}
```

**Response (201):**
```typescript
{
  success: true,
  data: {
    url: string;  // R2 public URL
  }
}
```

**Errors:**
- 400: Invalid file type
- 403: Insufficient permissions
- 413: File too large (>5MB)

---

## Rate Limiting

**Rules:**
- `/api/auth/login`: 5 requests per 15 minutes per IP
- `/api/auth/register`: 3 requests per hour per IP
- `/api/checkout/*`: 10 requests per minute per user
- `/api/admin/*`: 100 requests per minute per user
- All other endpoints: 60 requests per minute per user

**Response (429):**
```typescript
{
  success: false,
  error: {
    code: "RATE_LIMIT_EXCEEDED",
    message: "Too many requests. Please try again later.",
    retryAfter: 60  // Seconds
  }
}
```
