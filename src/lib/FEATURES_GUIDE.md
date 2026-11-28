# New Features Implementation Guide

This guide explains the new features added to Connect-Us and how to use them.

## Table of Contents

1. [Typing Indicators](#typing-indicators)
2. [Online Status & Presence](#online-status--presence)
3. [Message Search](#message-search)
4. [User Blocking](#user-blocking)

---

## Typing Indicators

### Overview
Shows real-time "is typing" indicator when another user is composing a message.

### How It Works
1. User starts typing in the message input
2. Typing event is emitted via API (debounced every 300ms)
3. Event is broadcast via Pusher to other users in the chat
4. Receiving user sees "User is typing..." indicator with animated dots
5. Automatically clears after 5 seconds of inactivity

### Database Model
```typescript
// src/models/typingIndicator.ts
{
  userId: ObjectId (indexed)
  receiverId: ObjectId (indexed)
  expiresAt: Date (5-second TTL, auto-deletes)
  createdAt: Date
  updatedAt: Date
}
```

### API Endpoint
```
POST /api/typing
{
  senderId: string;
  receiverId: string;
  socketId: string; // Pusher socket ID to exclude sender
}

Response:
{
  success: boolean;
  message: string;
}
```

### React Hook Usage

```typescript
import { useTypingIndicator } from "@/hooks/useTypingIndicator";
import { TypingIndicator } from "@/components/TypingIndicator";

function ChatPage() {
  const [remoteTyping, setRemoteTyping] = useState(false);
  const { handleTyping, stopTyping } = useTypingIndicator({
    senderId: currentUserId,
    receiverId: otherUserId,
    socketId: pusherSocketId,
    debounceMs: 300,
  });

  // Listen for typing events from Pusher
  useEffect(() => {
    const channel = pusher.subscribe("private-chat-...");
    channel.bind("user-typing", (data) => {
      setRemoteTyping(true);
      // Auto-clear after 5 seconds
      setTimeout(() => setRemoteTyping(false), 5000);
    });
  }, []);

  return (
    <>
      <textarea
        onInput={handleTyping}
        onBlur={stopTyping}
      />
      <TypingIndicator
        isVisible={remoteTyping}
        userName="John Doe"
      />
    </>
  );
}
```

### Component Usage

```typescript
import { TypingIndicator } from "@/components/TypingIndicator";

<TypingIndicator
  userName="John Doe"
  isVisible={isUserTyping}
/>
```

### Best Practices
- Debounce typing events to reduce API calls
- Clear typing status after 5 seconds of no activity
- Always unsubscribe from channels on unmount
- Use socket ID to prevent sender from seeing own typing indicator

---

## Online Status & Presence

### Overview
Tracks user online status (online/away/offline) and last seen timestamp in real-time.

### How It Works
1. User logs in → status set to "online"
2. Heartbeat sent every 30 seconds to keep presence alive
3. After 15 minutes of inactivity → status changes to "away"
4. When user logs out → status set to "offline"
5. Page visibility changes are detected (pauses heartbeat when tab hidden)

### User Model Updates
```typescript
// Added to User schema
{
  status: "online" | "away" | "offline" (default: "active")
  lastSeen: Date (timestamp)
}
```

### API Endpoint
```
POST /api/presence
{
  userId: string;
  status: "online" | "away" | "offline";
}

Response:
{
  success: boolean;
  data: {
    id: string;
    status: string;
    lastSeen: Date;
  }
}
```

### React Hook Usage

```typescript
import { usePresence } from "@/hooks/usePresence";

function App() {
  const { currentStatus, updatePresence } = usePresence({
    userId: currentUserId,
    enabled: true,
    heartbeatInterval: 30000, // 30 seconds
    awayAfter: 15 * 60 * 1000, // 15 minutes
  });

  // Status automatically updates based on activity
  // No manual calls needed in most cases
}
```

### Component Usage

```typescript
import { OnlineStatus, OnlineStatusBadge } from "@/components/OnlineStatus";

// Simple indicator
<OnlineStatus
  status="online"
  lastSeen={lastSeenDate}
  showLabel={true}
  size="md"
/>

// Badge with more details
<OnlineStatusBadge
  status="away"
  lastSeen={lastSeenDate}
  compact={false}
/>
```

### Pusher Real-Time Updates
```typescript
pusher.subscribe("presence-channel")
  .bind("user-status-changed", (data) => {
    console.log(`${data.firstName} is now ${data.status}`);
  });
```

### Best Practices
- Initialize presence hook in root layout
- Heartbeat interval should be 30-60 seconds
- Adjust away timeout based on use case
- Always set status to "offline" on logout
- Monitor presence heartbeat in network tab

---

## Message Search

### Overview
Full-text search within a conversation with pagination support.

### How It Works
1. User enters search query (minimum 2 characters)
2. Query sent to backend with receiver ID
3. MongoDB regex search performed on message content
4. Results returned with pagination (50 per page)
5. Results are highlighted in UI

### API Endpoint
```
GET /api/messages/search?q=keyword&receiverId=X&skip=0&limit=50

Query Parameters:
- q (required): Search keyword
- receiverId (required): ID of other user in conversation
- skip (optional): Pagination offset (default: 0)
- limit (optional): Results per page (default: 50, max: 100)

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

### React Hook Usage

```typescript
import { useMessageSearch } from "@/hooks/useMessageSearch";

function ChatPage() {
  const {
    results,
    loading,
    error,
    pagination,
    search,
    loadMore,
    clear,
  } = useMessageSearch({
    receiverId: otherUserId,
  });

  const handleSearchInput = (query) => {
    if (query.length >= 2) {
      search(query);
    }
  };

  return (
    <>
      <input
        onChange={(e) => handleSearchInput(e.target.value)}
        placeholder="Search messages..."
      />

      {loading && <Spinner />}

      {results.map((msg) => (
        <div key={msg._id}>
          {/* Highlight matching text */}
          {msg.message}
        </div>
      ))}

      {pagination.hasMore && (
        <button onClick={loadMore}>Load More</button>
      )}

      <button onClick={clear}>Clear Search</button>
    </>
  );
}
```

### Component Usage

```typescript
import { MessageSearchBar } from "@/components/MessageSearchBar";

<MessageSearchBar
  onSearch={async (query) => {
    await search(query);
  }}
  onClear={() => clear()}
  loading={loading}
  resultCount={pagination.total}
  currentResult={results.length}
/>
```

### Database Query Optimization
```typescript
// Search uses MongoDB regex with text index
Message.find({
  $or: [
    { senderId: userId, receiverId, message: { $regex: query, $options: "i" } },
    { senderId: receiverId, receiverId: userId, message: { $regex: query, $options: "i" } }
  ]
})
.sort({ createdAt: -1 })
.skip(skip)
.limit(limit)
```

### Best Practices
- Require minimum 2 characters before searching
- Use pagination for large result sets
- Cache search results on client
- Highlight matching keywords in results
- Use debouncing for input fields

---

## User Blocking

### Overview
Prevent communication with blocked users. Blocked users cannot send messages and are hidden from chat list.

### How It Works
1. User initiates block action on target user
2. Optionally select reason (spam, harassment, etc.)
3. Block entry created in database
4. Blocked user is removed from chat list
5. Any messages from blocked user are hidden
6. User can unblock anytime from blocked list

### Database Models

#### UserBlocking Schema
```typescript
{
  userId: ObjectId (indexed) - who is blocking
  blockedUserId: ObjectId (indexed) - who is blocked
  reason: "spam" | "harassment" | "inappropriate" | "other"
  isDeleted: Boolean (soft delete)
  Unique index: (userId, blockedUserId)
}
```

### API Endpoints

#### Block User
```
POST /api/users/block
{
  blockedUserId: string;
  reason?: "spam" | "harassment" | "inappropriate" | "other";
}

Response:
{
  success: boolean;
  message: string;
  data: BlockingRecord;
}
```

#### Unblock User
```
DELETE /api/users/unblock?blockedUserId=X

Response:
{
  success: boolean;
  message: string;
}
```

#### Get Blocked Users
```
GET /api/users/blocked?limit=50&skip=0

Response:
{
  success: boolean;
  data: BlockedUser[];
  pagination: {
    total: number;
    limit: number;
    skip: number;
    hasMore: boolean;
  }
}
```

### React Hook Usage

```typescript
import { useUserBlocking } from "@/hooks/useUserBlocking";

function UserProfile({ userId }) {
  const {
    blockedUsers,
    loading,
    error,
    fetchBlockedUsers,
    blockUser,
    unblockUser,
    isUserBlocked,
  } = useUserBlocking({
    onBlockSuccess: (userId) => {
      toast.success("User blocked");
      // Remove from chat list, etc.
    },
    onUnblockSuccess: (userId) => {
      toast.success("User unblocked");
    },
  });

  // Fetch on mount
  useEffect(() => {
    fetchBlockedUsers();
  }, []);

  return (
    <>
      {isUserBlocked(userId) ? (
        <button onClick={() => unblockUser(userId)}>
          Unblock User
        </button>
      ) : (
        <button onClick={() => blockUser(userId, "harassment")}>
          Block User
        </button>
      )}

      <div>
        <h3>Blocked Users ({blockedUsers.length})</h3>
        {blockedUsers.map((user) => (
          <div key={user._id}>
            <span>{user.firstName} {user.lastName}</span>
            <button onClick={() => unblockUser(user._id)}>
              Unblock
            </button>
          </div>
        ))}
      </div>
    </>
  );
}
```

### Component Usage

```typescript
import { BlockUserDialog } from "@/components/BlockUserDialog";

function ChatHeader() {
  const [showBlockDialog, setShowBlockDialog] = useState(false);
  const { blockUser } = useUserBlocking();

  return (
    <>
      <button onClick={() => setShowBlockDialog(true)}>
        Block User
      </button>

      <BlockUserDialog
        isOpen={showBlockDialog}
        onClose={() => setShowBlockDialog(false)}
        userName="John Doe"
        onConfirm={async (reason) => {
          await blockUser(otherUserId, reason);
        }}
      />
    </>
  );
}
```

### Message Filtering Logic

After blocking a user, implement these checks:

```typescript
// When fetching messages
const messages = await Message.find({
  $or: [
    { senderId: userId, receiverId },
    { senderId: receiverId, receiverId: userId }
  ]
});

// Filter out messages from blocked users
const isUserBlocked = await UserBlocking.findOne({
  userId: currentUserId,
  blockedUserId: message.senderId._id
});

if (!isUserBlocked) {
  displayMessage(message);
}
```

### Chat List Filtering

```typescript
// When fetching chat list
const chatList = await ChatList.find({ $or: [{ userA }, { userB }] });

// Filter out chats with blocked users
const blockedUsers = await UserBlocking.find({ userId: currentUserId });
const blockedIds = blockedUsers.map(b => b.blockedUserId);

const filteredChats = chatList.filter(chat => {
  const otherUserId = chat.userA._id === userId ? chat.userB._id : chat.userA._id;
  return !blockedIds.includes(otherUserId);
});
```

### Best Practices
- Show clear warning before blocking
- Allow viewing reasons for blocks
- Support bulk unblocking
- Log blocking actions for moderation
- Never notify user they've been blocked
- Respect user privacy (don't show blocked users in search)

---

## Integration with Existing Features

### With Chat Pages
```typescript
// In ChatPage component
usePresence({ userId: currentUserId });
useTypingIndicator({ senderId, receiverId, socketId });
const { search } = useMessageSearch({ receiverId });
const { isUserBlocked } = useUserBlocking();

// Before displaying message
if (isUserBlocked(message.senderId._id)) {
  return null; // Don't display
}
```

### With Chat List
```typescript
// Filter out blocked users and their conversations
const filteredChats = chats.filter(chat => {
  const otherUserId = ...;
  return !isUserBlocked(otherUserId);
});
```

### With User Discovery
```typescript
// When showing user profiles
const { isUserBlocked } = useUserBlocking();

if (isUserBlocked(user._id)) {
  return <div>This user is blocked</div>;
}
```

---

## Testing

### Manual Testing Checklist
- [ ] Typing indicator appears and disappears correctly
- [ ] Online status updates in real-time
- [ ] "Away" status triggers after 15 min inactivity
- [ ] Message search returns correct results
- [ ] Search pagination works
- [ ] Block dialog appears and block is successful
- [ ] Blocked user messages don't appear
- [ ] Unblock functionality works
- [ ] Multiple devices show consistent presence
- [ ] Tab visibility changes affect presence heartbeat

### Sample Test Data
```bash
# Block a user
curl -X POST http://localhost:3000/api/users/block \
  -H "Authorization: Bearer TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"blockedUserId":"USER_ID","reason":"harassment"}'

# Search messages
curl "http://localhost:3000/api/messages/search?q=hello&receiverId=USER_ID&limit=20"

# Update presence
curl -X POST http://localhost:3000/api/presence \
  -H "Content-Type: application/json" \
  -d '{"userId":"USER_ID","status":"online"}'
```

---

## Performance Considerations

### Typing Indicators
- Debounced at 300ms to reduce API calls
- 5-second TTL reduces database bloat
- Pusher handles real-time delivery efficiently

### Presence Tracking
- 30-second heartbeat balances freshness vs. server load
- Database updates batched where possible
- Visibility API reduces unnecessary heartbeats when tab hidden

### Message Search
- Uses MongoDB regex (not full-text search yet)
- 50-result pagination limits response size
- Results limited to 100 per request max

### User Blocking
- Simple block entry lookup (O(1))
- Filtered from chat list via aggregation pipeline
- Scaled through indexed queries

---

## Future Enhancements

1. **Full-Text Search**: Migrate to MongoDB text indexes or Elasticsearch
2. **Search Highlighting**: Highlight matching keywords in results
3. **Search Filters**: Filter by date range, sender, etc.
4. **Block Notifications**: Notify admin if user blocks multiple people
5. **Unblock Requests**: Allow blocked users to request unblock
6. **Status Updates**: Show status history timeline
7. **Message Reactions**: React with emojis to messages
8. **Message Editing**: Edit sent messages (within time limit)
9. **Message Deletion**: Soft delete messages
10. **Group Blocking**: Block entire group/channel

