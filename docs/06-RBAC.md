# RESILIENT E-COMMERCE - ROLE-BASED ACCESS CONTROL (RBAC)

**Date:** October 29, 2025  
**Phase:** 0 - Planning

---

## Role Hierarchy

```
super_admin (Developer, Locked)
    ↓
manager (Store Owner)
    ↓
customer (Shoppers)
```

**Inheritance:** Higher roles have all permissions of lower roles

---

## Role Definitions

### 1. Super Admin
**Purpose:** Developer account with full system access  
**Locked:** Cannot be deleted or modified  
**Count:** 1 (seeded in database)  
**Email:** `developer@youremail.com`

**Permissions:**
- ✅ All manager permissions
- ✅ Manage user roles (promote customer → manager)
- ✅ View all users
- ✅ Access system logs
- ✅ Cannot be deleted or locked
- ❌ Cannot promote to super_admin (only one exists)

**Use Cases:**
- Emergency access
- Promote store owner to manager
- System maintenance
- Database migrations

---

### 2. Manager
**Purpose:** Store owner/administrator  
**Count:** 1-5 (business requirement)  
**Assigned By:** Super admin only

**Permissions:**
- ✅ All customer permissions
- ✅ **Products:** Create, read, update, delete (soft)
- ✅ **Inventory:** View, adjust stock, view logs
- ✅ **Orders:** View all, update status, add notes
- ✅ **Reviews:** View pending, approve/reject
- ✅ **Images:** Upload to R2
- ✅ **Dashboard:** Sales analytics, low stock alerts
- ❌ Cannot manage users or roles
- ❌ Cannot access super admin functions

**Use Cases:**
- Add new products
- Restock inventory
- Process orders (mark as shipped)
- Moderate reviews
- View sales reports

---

### 3. Customer
**Purpose:** Regular shoppers  
**Count:** Unlimited  
**Registration:** Self-service via `/register`

**Permissions:**
- ✅ **Products:** View catalog, search, filter
- ✅ **Cart:** Add, update, remove items
- ✅ **Checkout:** Place orders, pay via Stripe
- ✅ **Orders:** View own orders, track status
- ✅ **Reviews:** Submit (verified purchases only), edit own
- ✅ **Wishlist:** Add, remove products
- ✅ **Profile:** Update name, email, password
- ❌ Cannot access admin functions
- ❌ Cannot view other users' data

**Use Cases:**
- Browse products
- Purchase items
- Track orders
- Leave reviews
- Manage wishlist

---

## Permission Matrix

| Feature | Endpoint | None | Customer | Manager | Super Admin |
|---------|----------|------|----------|---------|-------------|
| **Authentication** |
| Register | POST /api/auth/register | ✅ | ✅ | ✅ | ✅ |
| Login | POST /api/auth/login | ✅ | ✅ | ✅ | ✅ |
| Logout | POST /api/auth/logout | ❌ | ✅ | ✅ | ✅ |
| Refresh Token | POST /api/auth/refresh | ✅ | ✅ | ✅ | ✅ |
| Verify Token | GET /api/auth/verify | ❌ | ✅ | ✅ | ✅ |
| **Products** |
| List Products | GET /api/products | ✅ | ✅ | ✅ | ✅ |
| Get Product | GET /api/products/:id | ✅ | ✅ | ✅ | ✅ |
| Create Product | POST /api/products | ❌ | ❌ | ✅ | ✅ |
| Update Product | PUT /api/products/:id | ❌ | ❌ | ✅ | ✅ |
| Delete Product | DELETE /api/products/:id | ❌ | ❌ | ✅ | ✅ |
| **Cart** |
| View Cart | GET /api/cart | 🔓 | ✅ | ✅ | ✅ |
| Add to Cart | POST /api/cart | 🔓 | ✅ | ✅ | ✅ |
| Update Cart Item | PUT /api/cart/:id | 🔓 | ✅ | ✅ | ✅ |
| Remove from Cart | DELETE /api/cart/:id | 🔓 | ✅ | ✅ | ✅ |
| Merge Cart | POST /api/cart/merge | ❌ | ✅ | ✅ | ✅ |
| **Inventory** |
| View Inventory | GET /api/inventory | ❌ | ❌ | ✅ | ✅ |
| Adjust Stock | PUT /api/inventory/:id | ❌ | ❌ | ✅ | ✅ |
| View Logs | GET /api/inventory/logs | ❌ | ❌ | ✅ | ✅ |
| **Checkout** |
| Validate Checkout | POST /api/checkout/validate | 🔓 | ✅ | ✅ | ✅ |
| Create Payment Intent | POST /api/checkout/create-payment-intent | 🔓 | ✅ | ✅ | ✅ |
| **Orders** |
| List Own Orders | GET /api/orders | ❌ | ✅ | ✅ | ✅ |
| Get Own Order | GET /api/orders/:id | ❌ | ✅ (own) | ✅ (all) | ✅ (all) |
| List All Orders | GET /api/admin/orders | ❌ | ❌ | ✅ | ✅ |
| Update Order Status | PUT /api/admin/orders/:id/status | ❌ | ❌ | ✅ | ✅ |
| **Reviews** |
| View Reviews | GET /api/reviews/product/:id | ✅ | ✅ | ✅ | ✅ |
| Check Eligibility | GET /api/reviews/can-review/:id | ❌ | ✅ | ✅ | ✅ |
| Submit Review | POST /api/reviews | ❌ | ✅ | ✅ | ✅ |
| Edit Own Review | PUT /api/reviews/:id | ❌ | ✅ (own) | ✅ (own) | ✅ (own) |
| View Pending | GET /api/admin/reviews/pending | ❌ | ❌ | ✅ | ✅ |
| Approve Review | PUT /api/admin/reviews/:id/approve | ❌ | ❌ | ✅ | ✅ |
| **Wishlist** |
| View Wishlist | GET /api/wishlist | ❌ | ✅ | ✅ | ✅ |
| Add to Wishlist | POST /api/wishlist | ❌ | ✅ | ✅ | ✅ |
| Remove from Wishlist | DELETE /api/wishlist/:id | ❌ | ✅ | ✅ | ✅ |
| **Customer** |
| View Dashboard | GET /api/customer/dashboard | ❌ | ✅ | ✅ | ✅ |
| Update Profile | PUT /api/customer/profile | ❌ | ✅ | ✅ | ✅ |
| Change Password | PUT /api/customer/password | ❌ | ✅ | ✅ | ✅ |
| **Admin** |
| List Users | GET /api/admin/users | ❌ | ❌ | ❌ | ✅ |
| Change User Role | PUT /api/admin/users/:id/role | ❌ | ❌ | ❌ | ✅ |
| **Upload** |
| Upload Image | POST /api/upload/image | ❌ | ❌ | ✅ | ✅ |

**Legend:**
- ✅ Allowed
- ❌ Denied
- 🔓 Guest allowed (session ID)
- ✅ (own) Only own resources
- ✅ (all) All resources

---

## Middleware Implementation

### Auth Middleware (Backend)
```typescript
import { Context, Next } from 'hono';
import { jwtVerify } from 'jose';

export async function authMiddleware(c: Context, next: Next) {
  const authHeader = c.req.header('Authorization');
  
  if (!authHeader?.startsWith('Bearer ')) {
    return c.json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Missing or invalid authorization header',
      },
    }, 401);
  }
  
  const token = authHeader.substring(7);
  
  try {
    const secret = new TextEncoder().encode(c.env.JWT_SECRET);
    const { payload } = await jwtVerify(token, secret);
    
    // Attach user to context
    c.set('user', {
      id: payload.sub as string,
      email: payload.email as string,
      role: payload.role as string,
    });
    
    await next();
  } catch (error) {
    return c.json({
      success: false,
      error: {
        code: 'UNAUTHORIZED',
        message: 'Invalid or expired token',
      },
    }, 401);
  }
}
```

### RBAC Middleware (Backend)
```typescript
import { Context, Next } from 'hono';

type Role = 'customer' | 'manager' | 'super_admin';

const roleHierarchy: Record<Role, number> = {
  customer: 1,
  manager: 2,
  super_admin: 3,
};

export function requireRole(minRole: Role) {
  return async (c: Context, next: Next) => {
    const user = c.get('user');
    
    if (!user) {
      return c.json({
        success: false,
        error: {
          code: 'UNAUTHORIZED',
          message: 'Authentication required',
        },
      }, 401);
    }
    
    const userRoleLevel = roleHierarchy[user.role as Role] || 0;
    const requiredRoleLevel = roleHierarchy[minRole];
    
    if (userRoleLevel < requiredRoleLevel) {
      return c.json({
        success: false,
        error: {
          code: 'FORBIDDEN',
          message: 'Insufficient permissions',
        },
      }, 403);
    }
    
    await next();
  };
}
```

### Usage Example (Backend)
```typescript
import { Hono } from 'hono';
import { authMiddleware, requireRole } from './middleware';

const app = new Hono();

// Public endpoint
app.get('/api/products', async (c) => {
  // Anyone can access
});

// Customer+ endpoint
app.get('/api/orders', authMiddleware, async (c) => {
  // Requires authentication
});

// Manager+ endpoint
app.post('/api/products', authMiddleware, requireRole('manager'), async (c) => {
  // Requires manager or super_admin
});

// Super admin only endpoint
app.get('/api/admin/users', authMiddleware, requireRole('super_admin'), async (c) => {
  // Requires super_admin
});
```

---

## Frontend Route Protection

### Protected Route Component
```typescript
import { Navigate, Outlet } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';

type Role = 'customer' | 'manager' | 'super_admin';

interface ProtectedRouteProps {
  minRole?: Role;
}

const roleHierarchy: Record<Role, number> = {
  customer: 1,
  manager: 2,
  super_admin: 3,
};

export function ProtectedRoute({ minRole = 'customer' }: ProtectedRouteProps) {
  const { user, isAuthenticated } = useAuthStore();
  
  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  
  if (minRole) {
    const userRoleLevel = roleHierarchy[user.role as Role] || 0;
    const requiredRoleLevel = roleHierarchy[minRole];
    
    if (userRoleLevel < requiredRoleLevel) {
      return <Navigate to="/forbidden" replace />;
    }
  }
  
  return <Outlet />;
}
```

### Router Configuration
```typescript
import { createBrowserRouter } from 'react-router-dom';
import { ProtectedRoute } from './components/auth/ProtectedRoute';

export const router = createBrowserRouter([
  // Public routes
  { path: '/', element: <Home /> },
  { path: '/products', element: <Products /> },
  { path: '/login', element: <Login /> },
  { path: '/register', element: <Register /> },
  
  // Customer routes
  {
    element: <ProtectedRoute minRole="customer" />,
    children: [
      { path: '/dashboard', element: <CustomerDashboard /> },
      { path: '/orders', element: <OrderHistory /> },
      { path: '/wishlist', element: <Wishlist /> },
      { path: '/profile', element: <ProfileSettings /> },
    ],
  },
  
  // Manager routes
  {
    element: <ProtectedRoute minRole="manager" />,
    children: [
      { path: '/admin', element: <AdminDashboard /> },
      { path: '/admin/products', element: <ProductManagement /> },
      { path: '/admin/orders', element: <OrderManagement /> },
      { path: '/admin/inventory', element: <InventoryManagement /> },
      { path: '/admin/reviews', element: <ReviewModeration /> },
    ],
  },
  
  // Super admin routes
  {
    element: <ProtectedRoute minRole="super_admin" />,
    children: [
      { path: '/admin/users', element: <UserManagement /> },
    ],
  },
]);
```

---

## Resource Ownership Checks

### Backend Example (Orders)
```typescript
app.get('/api/orders/:id', authMiddleware, async (c) => {
  const user = c.get('user');
  const orderId = c.req.param('id');
  
  const order = await db.query.orders.findFirst({
    where: eq(orders.id, orderId),
  });
  
  if (!order) {
    return c.json({ success: false, error: { code: 'NOT_FOUND' } }, 404);
  }
  
  // Managers and super_admins can view all orders
  const isAdmin = ['manager', 'super_admin'].includes(user.role);
  
  // Customers can only view their own orders
  if (!isAdmin && order.userId !== user.id) {
    return c.json({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'You can only view your own orders',
      },
    }, 403);
  }
  
  return c.json({ success: true, data: { order } });
});
```

### Frontend Example (Edit Review)
```typescript
function ReviewCard({ review }: { review: Review }) {
  const { user } = useAuthStore();
  
  const canEdit = user?.id === review.userId;
  const isAdmin = ['manager', 'super_admin'].includes(user?.role || '');
  
  return (
    <div>
      <p>{review.comment}</p>
      {canEdit && (
        <button onClick={handleEdit}>Edit</button>
      )}
      {isAdmin && !review.approved && (
        <button onClick={handleApprove}>Approve</button>
      )}
    </div>
  );
}
```

---

## Guest vs Authenticated Access

### Cart Access
- **Guest:** Can add to cart using session ID
- **Authenticated:** Cart tied to user ID
- **On Login:** Guest cart merged into user cart

### Checkout Access
- **Guest:** Can checkout without account (email required)
- **Authenticated:** Pre-filled shipping info, order history

### Implementation
```typescript
// Backend: Get cart items
app.get('/api/cart', async (c) => {
  const user = c.get('user'); // May be undefined
  const sessionId = c.req.header('X-Session-ID');
  
  let cartItems;
  
  if (user) {
    // Authenticated user
    cartItems = await db.query.cartItems.findMany({
      where: eq(cartItems.userId, user.id),
    });
  } else if (sessionId) {
    // Guest user
    cartItems = await db.query.cartItems.findMany({
      where: eq(cartItems.sessionId, sessionId),
    });
  } else {
    return c.json({ success: true, data: { items: [], subtotal: 0 } });
  }
  
  return c.json({ success: true, data: { items: cartItems } });
});
```

---

## Super Admin Protections

### Cannot Be Modified
```typescript
// Backend: Prevent super_admin modification
app.put('/api/admin/users/:id/role', authMiddleware, requireRole('super_admin'), async (c) => {
  const targetUserId = c.req.param('id');
  
  const targetUser = await db.query.users.findFirst({
    where: eq(users.id, targetUserId),
  });
  
  if (!targetUser) {
    return c.json({ success: false, error: { code: 'NOT_FOUND' } }, 404);
  }
  
  // Prevent modifying super_admin or locked users
  if (targetUser.role === 'super_admin' || targetUser.isLocked) {
    return c.json({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'Cannot modify super admin or locked users',
      },
    }, 403);
  }
  
  // Proceed with role change
  // ...
});
```

### Cannot Be Deleted
```typescript
// Backend: Prevent super_admin deletion
app.delete('/api/admin/users/:id', authMiddleware, requireRole('super_admin'), async (c) => {
  const targetUserId = c.req.param('id');
  
  const targetUser = await db.query.users.findFirst({
    where: eq(users.id, targetUserId),
  });
  
  if (targetUser?.isLocked) {
    return c.json({
      success: false,
      error: {
        code: 'FORBIDDEN',
        message: 'Cannot delete locked users',
      },
    }, 403);
  }
  
  // Proceed with soft delete
  // ...
});
```

---

## Role Promotion Flow

```mermaid
sequenceDiagram
    participant SuperAdmin
    participant Frontend
    participant API
    participant D1

    SuperAdmin->>Frontend: Navigate to /admin/users
    Frontend->>API: GET /api/admin/users
    API->>API: Verify super_admin role
    API->>D1: SELECT users WHERE role != 'super_admin'
    D1-->>API: User list
    API-->>Frontend: User data
    Frontend-->>SuperAdmin: Display user list
    
    SuperAdmin->>Frontend: Click "Promote to Manager"
    Frontend->>Frontend: Show confirmation modal
    SuperAdmin->>Frontend: Confirm promotion
    Frontend->>API: PUT /api/admin/users/:id/role { role: "manager" }
    API->>API: Verify super_admin role
    API->>D1: SELECT user WHERE id
    D1-->>API: User data
    
    alt User is locked or super_admin
        API-->>Frontend: 403 Forbidden
        Frontend-->>SuperAdmin: "Cannot modify this user"
    else User can be modified
        API->>D1: UPDATE users SET role = 'manager'
        D1-->>API: User updated
        API-->>Frontend: 200 OK + updated user
        Frontend-->>SuperAdmin: "User promoted successfully"
    end
```

---

## Testing RBAC

### Unit Tests (Backend)
```typescript
import { describe, it, expect } from 'vitest';
import { requireRole } from './middleware/rbac';

describe('RBAC Middleware', () => {
  it('should allow manager to access manager endpoint', async () => {
    const mockContext = {
      get: () => ({ role: 'manager' }),
      json: vi.fn(),
    };
    
    const middleware = requireRole('manager');
    await middleware(mockContext, async () => {});
    
    expect(mockContext.json).not.toHaveBeenCalled();
  });
  
  it('should deny customer access to manager endpoint', async () => {
    const mockContext = {
      get: () => ({ role: 'customer' }),
      json: vi.fn(),
    };
    
    const middleware = requireRole('manager');
    await middleware(mockContext, async () => {});
    
    expect(mockContext.json).toHaveBeenCalledWith(
      expect.objectContaining({ success: false }),
      403
    );
  });
});
```

### E2E Tests (Playwright)
```typescript
import { test, expect } from '@playwright/test';

test('customer cannot access admin dashboard', async ({ page }) => {
  // Login as customer
  await page.goto('/login');
  await page.fill('[name="email"]', 'customer@test.com');
  await page.fill('[name="password"]', 'Password123');
  await page.click('button[type="submit"]');
  
  // Try to access admin dashboard
  await page.goto('/admin');
  
  // Should be redirected to forbidden page
  await expect(page).toHaveURL('/forbidden');
  await expect(page.locator('h1')).toContainText('403');
});

test('manager can access product management', async ({ page }) => {
  // Login as manager
  await page.goto('/login');
  await page.fill('[name="email"]', 'manager@test.com');
  await page.fill('[name="password"]', 'Password123');
  await page.click('button[type="submit"]');
  
  // Access admin dashboard
  await page.goto('/admin/products');
  
  // Should see product management page
  await expect(page.locator('h1')).toContainText('Product Management');
});
```

---

## Next Steps

1. ✅ RBAC specification defined
2. ⏭️ Design deployment pipeline
3. ⏭️ Implement auth middleware
4. ⏭️ Implement RBAC middleware
5. ⏭️ Create protected route components
