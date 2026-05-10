# RESILIENT E-COMMERCE - AUTHENTICATION FLOW

**Date:** October 29, 2025  
**Phase:** 0 - Planning

---

## Authentication Strategy

### Token Types
- **Access Token (JWT):** Short-lived (7 days), stored in memory/localStorage
- **Refresh Token:** Long-lived (30 days), stored in httpOnly cookie
- **Session ID:** For guest carts, stored in localStorage

### Security Features
- **Password Hashing:** bcrypt with cost factor 12
- **JWT Signing:** HS256 algorithm with secret key
- **httpOnly Cookies:** Prevents XSS attacks on refresh tokens
- **CORS:** Strict origin validation
- **Rate Limiting:** Prevents brute force attacks

---

## Registration Flow

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant API
    participant D1
    participant Bcrypt

    User->>Frontend: Fill registration form
    Frontend->>Frontend: Validate with Zod
    Frontend->>API: POST /api/auth/register
    API->>API: Validate request body
    API->>D1: Check if email exists
    alt Email exists
        D1-->>API: User found
        API-->>Frontend: 409 Conflict
        Frontend-->>User: "Email already registered"
    else Email available
        D1-->>API: No user found
        API->>Bcrypt: Hash password (cost 12)
        Bcrypt-->>API: Password hash
        API->>D1: INSERT INTO users
        D1-->>API: User created
        API->>API: Generate access token (7d)
        API->>API: Generate refresh token (30d)
        API->>D1: INSERT INTO sessions
        API-->>Frontend: 201 Created + tokens
        Note over API,Frontend: Set httpOnly cookie
        Frontend->>Frontend: Store access token
        Frontend->>Frontend: Store user in Zustand
        Frontend-->>User: Redirect to dashboard
    end
```

---

## Login Flow

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant API
    participant D1
    participant Bcrypt

    User->>Frontend: Enter email & password
    Frontend->>Frontend: Validate with Zod
    Frontend->>API: POST /api/auth/login
    API->>API: Validate request body
    API->>D1: SELECT user WHERE email
    alt User not found
        D1-->>API: No user
        API-->>Frontend: 401 Unauthorized
        Frontend-->>User: "Invalid credentials"
    else User found
        D1-->>API: User data
        alt Account locked
            API-->>Frontend: 403 Forbidden
            Frontend-->>User: "Account locked"
        else Account active
            API->>Bcrypt: Compare password
            alt Password incorrect
                Bcrypt-->>API: No match
                API-->>Frontend: 401 Unauthorized
                Frontend-->>User: "Invalid credentials"
            else Password correct
                Bcrypt-->>API: Match
                API->>API: Generate access token (7d)
                API->>API: Generate refresh token (30d)
                API->>D1: INSERT INTO sessions
                API->>API: Check for guest cart
                alt Guest cart exists
                    API->>D1: Merge cart items
                    API->>D1: DELETE guest cart
                end
                API-->>Frontend: 200 OK + tokens
                Note over API,Frontend: Set httpOnly cookie
                Frontend->>Frontend: Store access token
                Frontend->>Frontend: Store user in Zustand
                Frontend->>API: GET /api/cart (fetch merged cart)
                API-->>Frontend: Cart data
                Frontend-->>User: Redirect to home/dashboard
            end
        end
    end
```

---

## Token Refresh Flow

```mermaid
sequenceDiagram
    participant Frontend
    participant API
    participant D1

    Frontend->>API: Request with expired access token
    API-->>Frontend: 401 Unauthorized
    Frontend->>Frontend: Detect 401 error
    Frontend->>API: POST /api/auth/refresh
    Note over Frontend,API: Refresh token in httpOnly cookie
    API->>API: Extract refresh token from cookie
    API->>D1: SELECT session WHERE refresh_token
    alt Session not found or expired
        D1-->>API: No session
        API-->>Frontend: 401 Unauthorized
        Frontend->>Frontend: Clear auth state
        Frontend-->>Frontend: Redirect to login
    else Session valid
        D1-->>API: Session data
        API->>D1: SELECT user WHERE id
        D1-->>API: User data
        API->>API: Generate new access token (7d)
        API-->>Frontend: 200 OK + new access token
        Frontend->>Frontend: Store new access token
        Frontend->>API: Retry original request
        API-->>Frontend: Original response
    end
```

---

## Logout Flow

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant API
    participant D1

    User->>Frontend: Click logout
    Frontend->>API: POST /api/auth/logout
    Note over Frontend,API: Access token in header
    API->>API: Verify JWT
    API->>API: Extract user ID from token
    API->>D1: DELETE FROM sessions WHERE user_id
    D1-->>API: Session deleted
    API-->>Frontend: 200 OK
    Note over API,Frontend: Clear httpOnly cookie
    Frontend->>Frontend: Clear access token
    Frontend->>Frontend: Clear user from Zustand
    Frontend->>Frontend: Clear cart (if not guest)
    Frontend-->>User: Redirect to home
```

---

## Protected Route Flow

```mermaid
sequenceDiagram
    participant User
    participant Frontend
    participant ProtectedRoute
    participant AuthStore
    participant API

    User->>Frontend: Navigate to /dashboard
    Frontend->>ProtectedRoute: Render route
    ProtectedRoute->>AuthStore: Check if authenticated
    alt Not authenticated
        AuthStore-->>ProtectedRoute: No user
        ProtectedRoute->>API: GET /api/auth/verify
        Note over ProtectedRoute,API: Access token in header
        alt Token invalid/expired
            API-->>ProtectedRoute: 401 Unauthorized
            ProtectedRoute->>Frontend: Redirect to /login
            Frontend-->>User: Show login page
        else Token valid
            API-->>ProtectedRoute: User data
            ProtectedRoute->>AuthStore: Set user
            ProtectedRoute-->>User: Show dashboard
        end
    else Authenticated
        AuthStore-->>ProtectedRoute: User exists
        ProtectedRoute->>ProtectedRoute: Check role requirements
        alt Insufficient role
            ProtectedRoute-->>User: Show 403 Forbidden
        else Sufficient role
            ProtectedRoute-->>User: Show dashboard
        end
    end
```

---

## Guest Cart to User Cart Migration

```mermaid
sequenceDiagram
    participant Guest
    participant Frontend
    participant API
    participant D1

    Note over Guest,Frontend: Guest adds items to cart
    Guest->>Frontend: Add product to cart
    Frontend->>Frontend: Generate session_id (UUID)
    Frontend->>Frontend: Store session_id in localStorage
    Frontend->>API: POST /api/cart
    Note over Frontend,API: session_id in header
    API->>D1: INSERT INTO cart_items (session_id)
    D1-->>API: Cart item created
    API-->>Frontend: Cart item data
    
    Note over Guest,Frontend: Guest logs in
    Guest->>Frontend: Login
    Frontend->>API: POST /api/auth/login
    API->>D1: Authenticate user
    API->>D1: SELECT cart_items WHERE session_id
    D1-->>API: Guest cart items
    
    loop For each guest cart item
        API->>D1: SELECT cart_items WHERE user_id AND product_id AND size
        alt Item exists in user cart
            D1-->>API: Existing item
            API->>D1: UPDATE quantity = quantity + guest_quantity
        else Item doesn't exist
            D1-->>API: No item
            API->>D1: UPDATE cart_items SET user_id, session_id = NULL
        end
    end
    
    API->>D1: DELETE cart_items WHERE session_id (cleanup)
    API-->>Frontend: Login success
    Frontend->>Frontend: Clear session_id from localStorage
    Frontend->>API: GET /api/cart (fetch merged cart)
    API-->>Frontend: Merged cart data
    Frontend-->>Guest: Show updated cart
```

---

## JWT Token Structure

### Access Token Payload
```typescript
{
  sub: string;           // User ID
  email: string;
  role: string;          // "customer" | "manager" | "super_admin"
  iat: number;           // Issued at (Unix timestamp)
  exp: number;           // Expires at (Unix timestamp, +7 days)
}
```

### Refresh Token Payload
```typescript
{
  sub: string;           // User ID
  type: "refresh";
  iat: number;
  exp: number;           // Expires at (+30 days)
}
```

### Token Generation (Backend)
```typescript
import { SignJWT } from 'jose';

async function generateAccessToken(user: User): Promise<string> {
  const secret = new TextEncoder().encode(env.JWT_SECRET);
  
  return await new SignJWT({
    sub: user.id,
    email: user.email,
    role: user.role,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(secret);
}

async function generateRefreshToken(userId: string): Promise<string> {
  const secret = new TextEncoder().encode(env.JWT_SECRET);
  
  return await new SignJWT({
    sub: userId,
    type: 'refresh',
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(secret);
}
```

### Token Verification (Backend)
```typescript
import { jwtVerify } from 'jose';

async function verifyAccessToken(token: string): Promise<JWTPayload> {
  const secret = new TextEncoder().encode(env.JWT_SECRET);
  
  try {
    const { payload } = await jwtVerify(token, secret);
    return payload;
  } catch (error) {
    throw new Error('Invalid token');
  }
}
```

---

## Axios Interceptor (Frontend)

### Request Interceptor
```typescript
import axios from 'axios';
import { useAuthStore } from '@/store/authStore';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  withCredentials: true, // Send cookies
});

// Add access token to requests
api.interceptors.request.use(
  (config) => {
    const token = useAuthStore.getState().accessToken;
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    
    // Add session ID for guest carts
    const sessionId = localStorage.getItem('session_id');
    if (sessionId && !token) {
      config.headers['X-Session-ID'] = sessionId;
    }
    
    return config;
  },
  (error) => Promise.reject(error)
);
```

### Response Interceptor (Token Refresh)
```typescript
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    
    // If 401 and not already retried
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;
      
      try {
        // Try to refresh token
        const { data } = await axios.post(
          `${import.meta.env.VITE_API_URL}/api/auth/refresh`,
          {},
          { withCredentials: true }
        );
        
        // Update access token
        useAuthStore.getState().setAccessToken(data.data.accessToken);
        
        // Retry original request
        originalRequest.headers.Authorization = `Bearer ${data.data.accessToken}`;
        return api(originalRequest);
      } catch (refreshError) {
        // Refresh failed, logout user
        useAuthStore.getState().logout();
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }
    
    return Promise.reject(error);
  }
);
```

---

## Security Best Practices

### Password Requirements
- Minimum 8 characters
- At least 1 uppercase letter
- At least 1 number
- At least 1 special character (optional but recommended)

### Zod Schema
```typescript
import { z } from 'zod';

export const passwordSchema = z
  .string()
  .min(8, 'Password must be at least 8 characters')
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

export const registerSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: passwordSchema,
  firstName: z.string().min(1, 'First name is required').max(50),
  lastName: z.string().min(1, 'Last name is required').max(50),
});
```

### Rate Limiting
```typescript
// Login endpoint: 5 attempts per 15 minutes per IP
// Register endpoint: 3 attempts per hour per IP
// Implemented via Cloudflare Workers middleware
```

### CORS Configuration
```typescript
import { cors } from 'hono/cors';

app.use('*', cors({
  origin: env.FRONTEND_URL, // Only allow frontend domain
  credentials: true,         // Allow cookies
  allowMethods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowHeaders: ['Content-Type', 'Authorization', 'X-Session-ID'],
}));
```

### Cookie Configuration
```typescript
// Set refresh token cookie
context.cookie('refresh_token', refreshToken, {
  httpOnly: true,      // Prevent JavaScript access
  secure: true,        // HTTPS only
  sameSite: 'strict',  // CSRF protection
  maxAge: 30 * 24 * 60 * 60, // 30 days
  path: '/',
});
```

---

## Session Management

### Session Cleanup
- **Automatic:** Delete expired sessions on login/refresh
- **Manual:** User can view and revoke active sessions (future feature)
- **Scheduled:** Daily cleanup job via Cloudflare Cron Triggers

### Session Table Query
```sql
-- Delete expired sessions
DELETE FROM sessions 
WHERE datetime(expires_at) < datetime('now');
```

---

## Error Handling

### Authentication Errors
```typescript
// 401 Unauthorized
{
  success: false,
  error: {
    code: "UNAUTHORIZED",
    message: "Invalid or expired token"
  }
}

// 403 Forbidden
{
  success: false,
  error: {
    code: "FORBIDDEN",
    message: "Account is locked"
  }
}

// 409 Conflict
{
  success: false,
  error: {
    code: "EMAIL_EXISTS",
    message: "Email is already registered"
  }
}
```

### Frontend Error Display
```typescript
// Toast notification for auth errors
import { toast } from '@/components/common/Toast';

try {
  await api.post('/api/auth/login', credentials);
} catch (error) {
  if (error.response?.data?.error) {
    toast.error(error.response.data.error.message);
  } else {
    toast.error('An unexpected error occurred');
  }
}
```

---

## Next Steps

1. ✅ Authentication flow designed
2. ⏭️ Define RBAC specification
3. ⏭️ Design deployment pipeline
4. ⏭️ Implement auth middleware
5. ⏭️ Create auth service layer
