# Pagination Implementation Guide

This guide explains how to use pagination throughout the Connect-Us application.

## Overview

Pagination is crucial for performance and scalability. This implementation provides:
- **Cursor-based pagination** for efficient database queries
- **Offset-based pagination** for better UX with page numbers
- **Infinite scroll** for mobile-friendly loading
- **Lazy loading** with Intersection Observer API

## API Endpoints

### Paginated Messages
```
GET /api/messages/paginated?receiverId=X&limit=50&skip=0

Query Parameters:
- receiverId (required): ID of the other user
- limit (optional): Items per page (default: 50, max: 100)
- skip (optional): Offset (default: 0)

Response:
{
  success: boolean;
  data: Message[];
  pagination: {
    total: number;
    limit: number;
    skip: number;
    hasMore: boolean;
  }
}
```

### Paginated Users
```
GET /api/users/paginated?limit=20&skip=0&search=query&sortBy=recent

Query Parameters:
- limit (optional): Items per page (default: 20, max: 100)
- skip (optional): Offset (default: 0)
- search (optional): Search by name, phone, or email
- sortBy (optional): 'name' | 'recent' (default: 'recent')

Response:
{
  success: boolean;
  data: User[];
  pagination: {
    total: number;
    limit: number;
    skip: number;
    hasMore: boolean;
  }
}
```

## React Hooks

### 1. usePagination - State Management

Basic pagination state management without data fetching.

```typescript
import { usePagination } from "@/hooks/usePagination";

function MyComponent() {
  const pagination = usePagination({
    initialLimit: 20,
    initialPage: 1,
  });

  return (
    <>
      <div>
        Current Page: {pagination.currentPage}
        Total Pages: {pagination.getTotalPages()}
        Has More: {pagination.hasMore}
      </div>

      <button onClick={() => pagination.nextPage()}>Next</button>
      <button onClick={() => pagination.prevPage()}>Previous</button>
      <button onClick={() => pagination.goToPage(5)}>Go to page 5</button>
    </>
  );
}
```

### 2. usePaginatedFetch - Pagination with API Calls

Fetches data for the current page automatically.

```typescript
import { usePaginatedFetch } from "@/hooks/usePaginatedFetch";
import api from "@/lib/axios";

function UsersList() {
  const {
    data: users,
    loading,
    error,
    currentPage,
    getTotalPages,
    nextPage,
    prevPage,
    refetch,
  } = usePaginatedFetch({
    fetcher: async (skip, limit) => {
      const response = await api.get("/api/users/paginated", {
        params: { skip, limit },
      });
      return response.data;
    },
    initialLimit: 20,
  });

  if (loading) return <Skeleton count={5} />;
  if (error) return <Alert variant="error">{error}</Alert>;

  return (
    <>
      <div>
        {users.map((user) => (
          <UserCard key={user._id} user={user} />
        ))}
      </div>

      <Pagination
        currentPage={currentPage}
        totalPages={getTotalPages()}
        onPageChange={(page) => {
          // Manual page change if needed
        }}
      />
    </>
  );
}
```

### 3. useInfiniteScroll - Lazy Loading

Auto-loads more items as user scrolls to bottom.

```typescript
import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";
import api from "@/lib/axios";

function MessagesList({ receiverId }) {
  const {
    items: messages,
    loading,
    hasMore,
    sentryRef,
    reload,
  } = useInfiniteScroll({
    fetcher: async (skip, limit) => {
      const response = await api.get("/api/messages/paginated", {
        params: { receiverId, skip, limit },
      });
      return response.data;
    },
    limit: 50,
    threshold: 200, // Load more when 200px from bottom
  });

  return (
    <div className="message-list">
      {messages.map((msg) => (
        <MessageBubble key={msg._id} message={msg} />
      ))}

      {/* Trigger for infinite scroll */}
      <div ref={sentryRef} />

      {loading && <Spinner />}
      {!hasMore && <p>No more messages</p>}
    </div>
  );
}
```

## UI Components

### Pagination Component

Display page numbers and navigation buttons.

```typescript
import { Pagination } from "@/components/ui/Pagination";

<Pagination
  currentPage={1}
  totalPages={10}
  onPageChange={(page) => goToPage(page)}
  disabled={loading}
  showPageNumbers={true}
  maxVisiblePages={7}
  size="md"
/>
```

Props:
- `currentPage` (number): Current page number
- `totalPages` (number): Total number of pages
- `onPageChange` (function): Callback when page changes
- `disabled` (boolean): Disable pagination
- `showPageNumbers` (boolean): Show page number buttons
- `maxVisiblePages` (number): Max visible page buttons (default: 7)
- `size` (string): 'sm' | 'md' (default: 'md')

### InfiniteScroll Component

Trigger infinite scroll loading.

```typescript
import { InfiniteScroll } from "@/components/ui/Pagination";

<div className="items-container">
  {items.map(item => <Item key={item.id} {...item} />)}
  <InfiniteScroll
    hasMore={hasMore}
    isLoading={loading}
    onLoadMore={() => loadMore()}
    threshold={100}
  />
</div>
```

Props:
- `hasMore` (boolean): Are there more items?
- `isLoading` (boolean): Currently loading?
- `onLoadMore` (function): Callback to load more
- `threshold` (number): Pixels from bottom before loading (default: 100)

## Implementation Examples

### Example 1: Traditional Pagination (Chat List)

```typescript
"use client";

import { usePaginatedFetch } from "@/hooks/usePaginatedFetch";
import { Pagination } from "@/components/ui/Pagination";
import api from "@/lib/axios";

export function ChatList() {
  const {
    data: chats,
    loading,
    currentPage,
    getTotalPages,
    goToPage,
  } = usePaginatedFetch({
    fetcher: async (skip, limit) => {
      const response = await api.get("/api/chats/paginated", {
        params: { skip, limit },
      });
      return response.data;
    },
    initialLimit: 15,
  });

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        {chats.map((chat) => (
          <ChatCard key={chat._id} chat={chat} />
        ))}
      </div>

      {getTotalPages() > 1 && (
        <Pagination
          currentPage={currentPage}
          totalPages={getTotalPages()}
          onPageChange={goToPage}
          disabled={loading}
        />
      )}
    </div>
  );
}
```

### Example 2: Infinite Scroll (Messages)

```typescript
"use client";

import { useInfiniteScroll } from "@/hooks/useInfiniteScroll";
import { Spinner } from "@/components/ui/Spinner";
import api from "@/lib/axios";
import { useRef, useEffect } from "react";

export function MessageThread({ receiverId }) {
  const { items: messages, loading, sentryRef } = useInfiniteScroll({
    fetcher: async (skip, limit) => {
      const response = await api.get("/api/messages/paginated", {
        params: { receiverId, skip, limit },
      });
      return response.data;
    },
    limit: 50,
  });

  const containerRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to bottom on new messages
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [messages.length]);

  return (
    <div ref={containerRef} className="flex-1 overflow-y-auto">
      <div className="space-y-2">
        {messages.map((msg) => (
          <MessageBubble key={msg._id} message={msg} />
        ))}
      </div>

      <div ref={sentryRef} />
      {loading && <Spinner size="sm" />}
    </div>
  );
}
```

### Example 3: Search with Pagination (User Discovery)

```typescript
"use client";

import { usePaginatedFetch } from "@/hooks/usePaginatedFetch";
import { useState } from "react";
import api from "@/lib/axios";
import { Input } from "@/components/ui/Input";
import { Pagination } from "@/components/ui/Pagination";

export function UserDiscovery() {
  const [search, setSearch] = useState("");

  const {
    data: users,
    loading,
    currentPage,
    getTotalPages,
    goToPage,
    refetch,
  } = usePaginatedFetch({
    fetcher: async (skip, limit) => {
      const response = await api.get("/api/users/paginated", {
        params: { skip, limit, search },
      });
      return response.data;
    },
    initialLimit: 20,
  });

  const handleSearch = (value: string) => {
    setSearch(value);
    goToPage(1); // Reset to first page on new search
  };

  return (
    <div className="space-y-4">
      <Input
        type="text"
        placeholder="Search users..."
        value={search}
        onChange={(e) => handleSearch(e.target.value)}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {users.map((user) => (
          <UserCard key={user._id} user={user} />
        ))}
      </div>

      {getTotalPages() > 1 && (
        <Pagination
          currentPage={currentPage}
          totalPages={getTotalPages()}
          onPageChange={goToPage}
          disabled={loading}
        />
      )}
    </div>
  );
}
```

## Database Query Optimization

### Indexes for Pagination

```javascript
// Message indexes
MessageSchema.index({ senderId: 1, createdAt: -1 });
MessageSchema.index({ receiverId: 1, createdAt: -1 });

// User indexes
UserSchema.index({ status: 1, isDeleted: 1 });
UserSchema.index({ firstName: 1, lastName: 1 });
UserSchema.index({ phoneNumber: 1 });
UserSchema.index({ email: 1 });
```

### Query Performance Tips

1. **Use `.lean()` for read-only queries** (10x faster)
   ```javascript
   User.find({}).lean(); // Only get plain objects, not Mongoose documents
   ```

2. **Select only needed fields**
   ```javascript
   User.find({}).select("firstName lastName email"); // Exclude password
   ```

3. **Avoid N+1 queries**
   ```javascript
   // ❌ BAD: N+1 queries
   const chats = await ChatList.find();
   for (const chat of chats) {
     const user = await User.findById(chat.userA); // Extra query per item
   }

   // ✅ GOOD: Single query with populate
   const chats = await ChatList.find().populate("userA userB");
   ```

4. **Sort on indexed fields**
   ```javascript
   // ✅ GOOD: Indexed field
   User.find({}).sort({ createdAt: -1 }).skip(0).limit(20);

   // ❌ BAD: Non-indexed field
   User.find({}).sort({ randomField: -1 }).skip(0).limit(20);
   ```

## Best Practices

### 1. Choose Right Pagination Method

| Use Case | Method | Reason |
|----------|--------|--------|
| Chat List | Paginated | Users want to jump to page 5 |
| Messages | Infinite Scroll | Natural conversation flow |
| User Discovery | Paginated | Search results need pages |
| Search Results | Paginated | Users jump between pages |
| News Feed | Infinite Scroll | Endless content stream |

### 2. Performance Targets

- **Load time**: < 500ms per page
- **Page size**: 20-50 items (not 1000+)
- **Database query**: < 100ms with proper indexes

### 3. UX Guidelines

- Show total count when possible (helps users understand data size)
- Disable next button when no more items
- Show loading state during fetch
- Cache pagination state (don't reset when navigating back)
- Infinite scroll threshold: 100-300px from bottom

### 4. Mobile Optimization

- Use smaller page sizes on mobile (20 vs 50)
- Prefer infinite scroll for touch devices
- Show loading skeleton while fetching
- Lazy load images in pagination

## Testing Checklist

- [ ] Pagination buttons enable/disable correctly
- [ ] Page numbers display correctly (with ellipsis)
- [ ] API requests use correct skip/limit values
- [ ] Infinite scroll triggers before reaching bottom
- [ ] Search with pagination works
- [ ] Sorting with pagination works
- [ ] Navigating back preserves pagination state
- [ ] Loading states display correctly
- [ ] Error states display correctly
- [ ] Mobile infinite scroll works smoothly

## Common Pitfalls

### 1. Fetching All Data
```typescript
// ❌ DON'T: Loads entire database
const all Users = await User.find({});

// ✅ DO: Use pagination
const users = await User.find({}).skip(0).limit(20);
```

### 2. Not Using Indexes
```typescript
// ❌ DON'T: Slow without index
User.find({}).sort({ randomField: -1 });

// ✅ DO: Sort on indexed field
User.find({}).sort({ createdAt: -1 });
```

### 3. Including Unnecessary Fields
```typescript
// ❌ DON'T: Large payloads
const users = await User.find({});

// ✅ DO: Select only needed fields
const users = await User.find({}).select("firstName lastName email");
```

### 4. Not Resetting on Search
```typescript
// ❌ DON'T: User searches but stays on page 10
handleSearch: (query) => {
  setSearch(query); // Stays on page 10
};

// ✅ DO: Reset to page 1 on search
handleSearch: (query) => {
  setSearch(query);
  goToPage(1); // Reset pagination
};
```

## References

- [MongoDB Skip/Limit](https://docs.mongodb.com/manual/reference/method/db.collection.find/)
- [Intersection Observer API](https://developer.mozilla.org/en-US/docs/Web/API/Intersection_Observer_API)
- [Pagination Best Practices](https://www.nngroup.com/articles/paging-revealed-results/)
