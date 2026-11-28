# Error Handling and Toast Notifications Guide

This guide explains how to implement robust error handling and user-friendly notifications in the Connect-Us application.

## Overview

The error handling system provides:
- **Standardized error codes** - Consistent error identification
- **User-friendly messages** - Non-technical error explanations
- **Toast notifications** - Non-intrusive error display
- **Error boundaries** - React component error catching
- **Automatic retries** - For recoverable network errors
- **Validation handling** - Form input validation

## Error Codes and Messages

### Authentication Errors (1xxx)

```typescript
AUTH_001: "Authentication token is missing. Please log in."
AUTH_002: "Your session has expired. Please log in again."
AUTH_003: "Your session has expired. Please log in again."
AUTH_004: "Invalid email or password."
AUTH_005: "Your account has been locked. Please contact support."
```

### Validation Errors (2xxx)

```typescript
VALIDATION_001: "Please check your input and try again."
VALIDATION_002: "Please enter a valid email address."
VALIDATION_003: "Please enter a valid phone number."
VALIDATION_004: "Password must be at least 8 characters..."
VALIDATION_005: "This field is required."
```

### Resource Errors (3xxx)

```typescript
RESOURCE_001: "The requested item was not found."
RESOURCE_002: "This item already exists."
RESOURCE_003: "This item has been deleted."
```

### Network Errors (4xxx)

```typescript
NETWORK_001: "Network connection error. Please check your internet."
NETWORK_002: "Request timed out. Please try again."
NETWORK_003: "Too many requests. Please wait a moment."
```

### Server Errors (5xxx)

```typescript
SERVER_001: "Server error. Please try again later."
SERVER_002: "Service is temporarily unavailable."
SERVER_003: "Database error. Please try again later."
```

### Business Logic Errors (6xxx)

```typescript
BUSINESS_001: "This user is blocked."
BUSINESS_002: "This operation is not allowed."
BUSINESS_003: "You don't have permission to perform this action."
```

## Usage Examples

### 1. Basic Error Handling in Components

```typescript
import { useErrorHandler } from "@/hooks/useErrorHandler";
import api from "@/lib/axios";

function MyComponent() {
  const { handleError, handleAsyncOperation } = useErrorHandler();

  const fetchData = async () => {
    try {
      const response = await api.get("/api/data");
      return response.data;
    } catch (error) {
      handleError(error, "fetching data");
    }
  };

  return (
    <button onClick={fetchData}>
      Load Data
    </button>
  );
}
```

### 2. Async Operation with Loading State

```typescript
function LoginForm() {
  const { handleAsyncOperation } = useErrorHandler();
  const [loading, setLoading] = useState(false);

  const handleLogin = async (email: string, password: string) => {
    setLoading(true);
    try {
      await handleAsyncOperation(
        () => api.post("/api/login", { email, password }),
        {
          loadingMessage: "Logging in...",
          successMessage: "Welcome back!",
          errorContext: "login",
        }
      );
    } finally {
      setLoading(false);
    }
  };

  return <form onSubmit={() => handleLogin(email, password)} />;
}
```

### 3. Validation Error Handling

```typescript
import { handleValidationError } from "@/lib/errorHandler";

function SignupForm() {
  const { handleValidationError } = useErrorHandler();
  const [errors, setErrors] = useState<Record<string, string>>({});

  const handleSubmit = (data: any) => {
    // Validate email
    const emailError = handleValidationError("email", data.email);
    if (emailError) {
      setErrors(prev => ({ ...prev, email: emailError.message }));
      return;
    }

    // Validate password
    const passwordError = handleValidationError("password", data.password);
    if (passwordError) {
      setErrors(prev => ({ ...prev, password: passwordError.message }));
      return;
    }

    // Submit form
    submitForm(data);
  };

  return <form onSubmit={handleSubmit} />;
}
```

### 4. Using Error Boundary

Wrap pages or sections with ErrorBoundary:

```typescript
import { ErrorBoundary } from "@/components/ErrorBoundary";

export default function ChatPage() {
  return (
    <ErrorBoundary onError={(error) => {
      console.error("Page error:", error);
    }}>
      <ChatPageContent />
    </ErrorBoundary>
  );
}
```

### 5. Retry Logic for Network Errors

```typescript
import { isRetriableError } from "@/lib/errorHandler";

function DataFetcher() {
  const { handleError } = useErrorHandler({
    onRetry: () => {
      // Automatically retried when user clicks "Retry"
      fetchData();
    },
  });

  const fetchData = async () => {
    try {
      const response = await api.get("/api/data");
    } catch (error) {
      const appError = handleError(error);
      
      if (isRetriableError(appError)) {
        // User will see "Retry" button in toast
        console.log("Error is retriable");
      }
    }
  };

  return <button onClick={fetchData}>Load</button>;
}
```

## Toast Notifications

### Success Notification

```typescript
import { toast } from "@/components/ui/Toast";

toast.success("Profile updated successfully!");
toast.success("Changes saved!", { duration: 2000 });
```

### Error Notification

```typescript
toast.error("Failed to update profile");
toast.error("Please try again", {
  action: { label: "Retry", onClick: retryFunction },
  duration: 5000,
});
```

### Info Notification

```typescript
toast.info("New message from John");
toast.info("You have 3 new chat requests");
```

### Warning Notification

```typescript
toast.warning("Your session will expire in 5 minutes");
toast.warning("This action cannot be undone");
```

### Loading Notification

```typescript
const toastId = toast.loading("Uploading file...");
// Later, dismiss and replace
setTimeout(() => {
  toast.dismiss(toastId);
  toast.success("Upload complete!");
}, 3000);
```

### Promise-based Notification

```typescript
toast.promise(
  fetchData(),
  {
    loading: "Loading your data...",
    success: "Data loaded successfully!",
    error: "Failed to load data",
  }
);
```

## API Error Handling Best Practices

### Standardize API Response Format

**Backend (src/app/api/route.ts):**

```typescript
export async function GET(request: NextRequest) {
  try {
    const data = await fetchData();
    return NextResponse.json({
      success: true,
      data,
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "SERVER_001",
          message: "Failed to fetch data",
        },
      },
      { status: 500 }
    );
  }
}
```

**Frontend (component):**

```typescript
const response = await api.get("/api/data");

if (!response.data.success) {
  const error = new AppError(
    response.data.error.code,
    response.status,
    response.data.error.message
  );
  handleError(error);
}
```

## Validation Examples

### Email Validation

```typescript
import { handleValidationError } from "@/lib/errorHandler";

const error = handleValidationError("email", "invalid-email");
// Returns: AppError with INVALID_EMAIL code
```

### Password Validation

```typescript
// Must have:
// - 8+ characters
// - At least one uppercase letter
// - At least one number
// - At least one special character (!@#$%^&*)

const error = handleValidationError("password", "Pass123!");
// Returns: null (valid)

const error = handleValidationError("password", "password");
// Returns: AppError with INVALID_PASSWORD code
```

### Phone Number Validation

```typescript
const error = handleValidationError("phoneNumber", "+1 (555) 123-4567");
// Returns: null (valid)
```

## Component Usage Patterns

### Form with Field-Level Error Display

```typescript
import { Input } from "@/components/ui/Input";
import { useErrorHandler } from "@/hooks/useErrorHandler";

function RegistrationForm() {
  const [data, setData] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const { handleValidationError } = useErrorHandler({ showToast: false });

  const validateField = (field: string, value: string) => {
    const error = handleValidationError(field, value);
    if (error) {
      setErrors(prev => ({ ...prev, [field]: error.message }));
      return false;
    }
    setErrors(prev => {
      const { [field]: _, ...rest } = prev;
      return rest;
    });
    return true;
  };

  return (
    <form>
      <Input
        label="Email"
        value={data.email}
        onChange={(e) => {
          setData(prev => ({ ...prev, email: e.target.value }));
          validateField("email", e.target.value);
        }}
        error={errors.email}
      />

      <Input
        label="Password"
        type="password"
        value={data.password}
        onChange={(e) => {
          setData(prev => ({ ...prev, password: e.target.value }));
          validateField("password", e.target.value);
        }}
        error={errors.password}
      />
    </form>
  );
}
```

### API Call with Error Handling

```typescript
import { useErrorHandler } from "@/hooks/useErrorHandler";

function ChatListFetcher() {
  const [chats, setChats] = useState([]);
  const [loading, setLoading] = useState(false);
  const { handleAsyncOperation } = useErrorHandler();

  const fetchChats = async () => {
    const data = await handleAsyncOperation(
      async () => {
        const response = await api.get("/api/chats");
        return response.data.data;
      },
      { errorContext: "fetching chats" }
    );

    if (data) {
      setChats(data);
    }
  };

  useEffect(() => {
    fetchChats();
  }, []);

  if (loading) return <Spinner />;
  return <ChatList chats={chats} />;
}
```

## Testing Error Scenarios

### Simulate Network Error

```typescript
// In browser console
document.cookie = "break-api=true";

// In API interceptor
if (document.cookie.includes("break-api=true")) {
  throw new Error("Network Error");
}
```

### Simulate Server Error

```typescript
// Return error from API
return NextResponse.json(
  {
    success: false,
    error: { code: ErrorCodes.INTERNAL_SERVER_ERROR },
  },
  { status: 500 }
);
```

### Simulate Validation Error

```typescript
// Test with invalid input
handleValidationError("email", "not-an-email");
```

## Error Handling Checklist

- [ ] All API calls have try-catch blocks
- [ ] All user inputs are validated before submission
- [ ] All async operations show loading state
- [ ] All errors display user-friendly messages
- [ ] Network errors show retry option
- [ ] Forms display field-level validation errors
- [ ] Error boundaries wrap page-level content
- [ ] Critical operations confirm before proceeding
- [ ] Sensitive errors don't expose internal details
- [ ] Errors are logged for debugging

## Performance Considerations

### Don't Show Toast for Every Event

```typescript
// ❌ BAD - Too many toasts
onChange={(value) => {
  handleValidationError("field", value);
}}

// ✅ GOOD - Validate on blur
onBlur={() => {
  handleValidationError("field", value);
}}
```

### Debounce Validation

```typescript
import { useMemo } from "react";

function MyForm() {
  const validateEmail = useMemo(
    () => debounce((email) => {
      const error = handleValidationError("email", email);
    }, 500),
    []
  );

  return (
    <input onChange={(e) => validateEmail(e.target.value)} />
  );
}
```

### Cache Validation Results

```typescript
const validationCache = new Map();

function validateField(field: string, value: string) {
  const key = `${field}:${value}`;
  if (validationCache.has(key)) {
    return validationCache.get(key);
  }

  const result = handleValidationError(field, value);
  validationCache.set(key, result);
  return result;
}
```

## Accessibility

### Error Messages Should Be Clear

```typescript
// ❌ BAD
"Error 2001"

// ✅ GOOD
"Please enter a valid email address"
```

### Associate Errors with Fields

```typescript
<div>
  <label htmlFor="email">Email</label>
  <input 
    id="email"
    aria-describedby="email-error"
  />
  <span id="email-error" className="error">
    {errors.email}
  </span>
</div>
```

### Use Proper ARIA Attributes

```typescript
<div role="alert" className="error-message">
  An error occurred while saving your changes.
</div>
```

## Logging and Monitoring

### Development Logging

```typescript
if (process.env.NODE_ENV === "development") {
  logger.debug("API Error", {
    url: error.config?.url,
    status: error.response?.status,
    data: error.response?.data,
  });
}
```

### Production Monitoring

```typescript
// Send to Sentry or similar service
Sentry.captureException(error, {
  tags: { section: "chat" },
  extra: { userId: currentUser.id },
});
```

## References

- [Toast Notifications Best Practices](https://www.nngroup.com/articles/toasts-pop-up-windows-popups/)
- [Error Handling in React](https://react.dev/reference/react/Component#catching-rendering-errors-with-an-error-boundary)
- [API Error Handling Patterns](https://httpwg.org/specs/rfc7231.html#status.codes)
- [Form Validation Best Practices](https://www.nngroup.com/articles/form-design-patterns/)
