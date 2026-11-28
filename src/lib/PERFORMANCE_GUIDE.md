# Performance Optimization Guide

This guide explains all performance optimizations implemented in Connect-Us and how to use them.

## Table of Contents

1. [Image Optimization](#image-optimization)
2. [Caching Strategy](#caching-strategy)
3. [Code Splitting](#code-splitting)
4. [Performance Monitoring](#performance-monitoring)
5. [API Optimization](#api-optimization)
6. [Database Optimization](#database-optimization)

---

## Image Optimization

### Overview
Images are the largest content on most web pages. We've implemented comprehensive image optimization.

### Features
- **Next.js Image Component**: Automatic format selection (WebP/AVIF), responsive sizing
- **Compression**: Client-side compression before upload
- **Lazy Loading**: Images load only when needed
- **Blur Placeholders**: Show blurred version while loading

### Usage

#### Using Next.js Image Component
```typescript
import Image from "next/image";

export function Avatar({ src, alt }: { src: string; alt: string }) {
  return (
    <Image
      src={src}
      alt={alt}
      width={48}
      height={48}
      placeholder="blur"
      blurDataURL="data:image/svg+xml..." // optional blur
      priority={false} // only true for LCP images
    />
  );
}
```

#### Generating Avatar from Initials
```typescript
import { generateInitialsAvatar } from "@/lib/imageOptimization";

const avatarUrl = generateInitialsAvatar("John", "Doe", 48);
// Returns: data:image/svg+xml;base64,...
```

#### Compressing Images Before Upload
```typescript
import { compressImage, isValidImage } from "@/lib/imageOptimization";

async function handleImageUpload(file: File) {
  if (!isValidImage(file)) {
    throw new Error("Invalid image file");
  }

  const compressed = await compressImage(file, 1024, 1024, 0.8);
  // Now upload compressed.base64
}
```

### Best Practices
- Always use `Next.js Image` component (never use `<img>`)
- Set `width` and `height` to prevent layout shift
- Use `placeholder="blur"` for perceived performance
- Set `priority={true}` only for Largest Contentful Paint image
- Use `sizes` prop for responsive images
- Compress images on client before upload

---

## Caching Strategy

### Overview
Implements TTL-based client-side caching to reduce API calls and improve response times.

### Cache TTL Values
- **SHORT**: 1 minute - For frequently changing data (typing status)
- **MEDIUM**: 5 minutes - For user data, messages (default)
- **LONG**: 15 minutes - For chat lists, user lists
- **VERY_LONG**: 1 hour - For static user data

### Usage

#### Using the Cache Hook
```typescript
import { useCachedFetch } from "@/hooks/useCache";
import { CACHE_KEYS, CACHE_TTL } from "@/lib/cache";

function ChatList() {
  const { data: chats, loading, error } = useCachedFetch(
    CACHE_KEYS.CHAT_LIST,
    async () => {
      const res = await api.get("/api/chats");
      return res.data.data;
    },
    { ttl: CACHE_TTL.LONG }
  );

  if (loading) return <Skeleton />;
  if (error) return <Error />;
  return <ChatListUI chats={data} />;
}
```

#### Manual Cache Operations
```typescript
import { cache, CACHE_KEYS, CACHE_TTL } from "@/lib/cache";

// Get cached value
const cachedUser = cache.get(CACHE_KEYS.USER_BY_PHONE("+1234567890"));

// Set cache value
cache.set(CACHE_KEYS.USER_BY_PHONE("+1234567890"), userData, CACHE_TTL.LONG);

// Get or fetch (automatic cache handling)
const user = await cache.getOrFetch(
  CACHE_KEYS.USER_BY_PHONE("+1234567890"),
  () => api.get("/api/users/by-phone/+1234567890"),
  CACHE_TTL.LONG
);

// Remove specific cache entry
cache.remove(CACHE_KEYS.USER_PROFILE);

// Clear all cache
cache.clear();
```

#### Invalidating Cache
```typescript
import { useCacheInvalidation } from "@/hooks/useCache";

function EditProfile() {
  const { invalidate } = useCacheInvalidation();

  async function handleSave(data: any) {
    await api.put("/api/users/profile", data);
    // Invalidate cached profile
    invalidate(CACHE_KEYS.USER_PROFILE);
  }
}
```

### Best Practices
- Cache read-heavy API calls (GET requests)
- Invalidate cache after mutations (POST/PUT/DELETE)
- Use appropriate TTL based on data freshness requirements
- Monitor cache size in development (cache.size())
- Clear cache on logout

---

## Code Splitting

### Overview
Only loads the code needed for the current page, reducing initial bundle size.

### Route-Based Splitting
Next.js automatically splits code by route. Each page/layout loads separately.

### Component-Level Splitting
For heavy components, use dynamic imports:

```typescript
import dynamic from "next/dynamic";

// Heavy components that might not be needed immediately
const DynamicChatPage = dynamic(
  () => import("./chatPage"),
  { loading: () => <Skeleton />, ssr: false }
);

function App() {
  return <DynamicChatPage />;
}
```

### Icon Tree-Shaking
Instead of importing entire icon library:

```typescript
// ❌ BAD - Imports all 1000+ icons
import * as Icons from "lucide-react";
const icon = Icons.Send;

// ✅ GOOD - Imports only needed icon
import { Send } from "lucide-react";
```

### Configuration
In `next.config.ts`, we have optimized package imports:
```typescript
experimental: {
  optimizePackageImports: ["lucide-react", "date-fns"],
}
```

This tells Next.js to tree-shake these packages automatically.

### Analyzing Bundle Size
```bash
npm run analyze
# Opens interactive bundle analyzer in browser
```

### Best Practices
- Import only what you need from packages
- Use dynamic imports for rarely-used components
- Keep route components thin (lazy load heavy features)
- Monitor bundle size in CI/CD pipeline
- Aim for < 100KB initial JS per route

---

## Performance Monitoring

### Overview
Tracks Core Web Vitals and application performance metrics.

### Core Web Vitals Tracked
- **FCP** (First Contentful Paint) - When first content appears
- **LCP** (Largest Contentful Paint) - When largest element loads
- **CLS** (Cumulative Layout Shift) - Visual stability
- **FID** (First Input Delay) - Responsiveness (deprecated, using INP now)
- **TTFB** (Time to First Byte) - Server response speed

### Usage

#### Initialize Monitoring
In your root layout:

```typescript
import { useInitializePerformanceMonitoring } from "@/hooks/usePerformance";

export default function RootLayout() {
  useInitializePerformanceMonitoring();
  
  return (
    <html>
      <body>...</body>
    </html>
  );
}
```

#### Measure Component Render
```typescript
import { useMeasureRender } from "@/hooks/usePerformance";

export function ChatList() {
  useMeasureRender("ChatList");
  // ... component code
}
```

#### Measure API Call
```typescript
import { measureAPICall } from "@/lib/performance";

function fetchMessages() {
  return measureAPICall("fetchMessages", () =>
    api.get("/api/messages")
  );
}
```

#### Access Metrics
```typescript
import { performanceMonitor } from "@/lib/performance";

const metrics = performanceMonitor.getMetrics();
console.log("FCP:", metrics.FCP);
console.log("LCP:", metrics.LCP);
```

### Reporting Metrics
Metrics are automatically sent to your analytics endpoint (if configured):

```bash
# In .env.local
NEXT_PUBLIC_ANALYTICS_ENDPOINT=https://your-analytics.com/metrics
```

### Best Practices
- Monitor performance regularly
- Set performance budgets per route
- Optimize routes with high LCP
- Use PerformanceObserver for long tasks
- Track real user metrics (not just lab metrics)

---

## API Optimization

### Overview
Improved API layer with retry logic, error handling, and request optimization.

### Features
- **Automatic Retries**: Exponential backoff for failed requests
- **Token Management**: Automatic token injection and refresh
- **Error Handling**: Standardized error responses
- **Request Logging**: Debug logging in development

### Usage

```typescript
import api from "@/lib/axios";

// All requests automatically include authorization token
const response = await api.get("/api/messages");

// Automatic retry on network errors and 5xx
// Exponential backoff: 1s, 2s, 4s, 8s...

// 401 errors automatically redirect to login
// 4xx errors are not retried

// Errors are logged in development
```

### Configuration
In `src/lib/axios.ts`, retry behavior is configured:
- Retries: 3 attempts
- Backoff: Exponential delay
- Retry on: Network errors and 5xx status codes only

### Best Practices
- Use the `api` instance instead of raw `axios`
- Handle 4xx errors explicitly in components
- Don't catch and swallow 401 errors
- Use proper error boundaries

---

## Database Optimization

### Message Indexes
```javascript
// In MongoDB via Mongoose
MessageSchema.index({ senderId: 1, createdAt: -1 });
MessageSchema.index({ receiverId: 1, createdAt: -1 });
```

These ensure fast queries by sender/receiver.

### Query Optimization Strategies

#### Lean Queries (read-only)
```javascript
// ✅ GOOD - 10x faster for large result sets
Message.find({ senderId }).lean();

// ❌ BAD - Full Mongoose documents (slower)
Message.find({ senderId });
```

#### Select Only Needed Fields
```javascript
// ✅ GOOD - Smaller payload
User.find({}).select("firstName lastName email");

// ❌ BAD - All fields (unnecessary data)
User.find({});
```

#### Pagination (not implemented yet, see Phase 5)
```javascript
// Load 50 messages at a time instead of all
Message.find({ receiverId }).skip(0).limit(50);
```

### Best Practices
- Use `.lean()` for read-only queries
- Use `.select()` to exclude unnecessary fields
- Create indexes for frequently queried fields
- Use aggregation pipeline for complex queries
- Monitor slow queries in production

---

## Performance Targets

### Current Targets (After All Optimizations)
- **FCP**: < 0.8s (-47% from baseline)
- **LCP**: < 1.5s (-40% from baseline)
- **TTI**: < 2.5s (-38% from baseline)
- **Bundle Size**: < 300KB (-45% from baseline)
- **DB Query Time**: < 100ms (-75% from baseline)
- **PageSpeed Score**: 85+

### Measuring Progress
```bash
# In production
npm run build
npm run analyze  # See bundle breakdown

# Local testing
npm run dev
# Open DevTools → Lighthouse → Run audit
```

---

## Troubleshooting

### High LCP
- Check if largest image is optimized
- Verify `priority={true}` is set on LCP image
- Check server response time (TTFB)
- Load heavy components lazily

### High CLS
- Set explicit dimensions on images
- Avoid late-loading fonts
- Don't insert content above the fold

### Large Bundle
```bash
npm run analyze
# Look for:
# - Duplicate packages
# - Heavy node_modules
# - Non-tree-shaken packages
```

### Slow API Calls
- Check network tab in DevTools
- Verify caching is working (200 from cache)
- Look for N+1 query problems
- Use `.lean()` on read queries

---

## References

- [Web Vitals](https://web.dev/vitals)
- [Next.js Image Optimization](https://nextjs.org/docs/app/building-your-application/optimizing/images)
- [Next.js Code Splitting](https://nextjs.org/docs/app/building-your-application/routing/dynamic-routes)
- [Core Web Vitals Guide](https://web.dev/performance-audits)
- [MongoDB Query Optimization](https://docs.mongodb.com/manual/core/query-performance)
