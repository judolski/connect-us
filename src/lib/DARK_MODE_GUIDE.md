# Dark Mode Implementation Guide

This guide explains how dark mode is implemented and how to use it in the Connect-Us application.

## Overview

The application uses `next-themes` library for robust dark mode support with:
- **System preference detection** - Respects user's OS theme setting
- **Persistent storage** - Remembers user's choice
- **No flash** - Prevents white flash on page load
- **CSS class strategy** - Uses Tailwind's `dark:` prefix

## Setup

### 1. Install Dependencies

Already included in `package.json`:
```json
"next-themes": "^0.3.0"
```

### 2. Add ThemeProvider to Root Layout

Wrap your entire application with `ThemeProvider`:

```typescript
// src/app/layout.tsx
import { ThemeProvider } from "@/components/ThemeProvider";
import { ToastProvider } from "@/components/ui/Toast";

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>
        <ThemeProvider defaultTheme="system">
          {children}
          <ToastProvider />
        </ThemeProvider>
      </body>
    </html>
  );
}
```

### 3. Enable Dark Mode in Tailwind Config

Already configured in `tailwind.config.js`:

```javascript
module.exports = {
  darkMode: 'class', // Uses class-based dark mode
  // ... rest of config
}
```

## Using Dark Mode

### 1. Use the useTheme Hook

Access theme state and controls:

```typescript
import { useTheme } from "@/hooks/useTheme";

function MyComponent() {
  const { theme, setTheme, isDark, mounted } = useTheme();

  if (!mounted) return null; // Avoid hydration mismatch

  return (
    <div>
      <p>Current theme: {theme}</p>
      <p>Is dark mode: {isDark ? "Yes" : "No"}</p>
      
      <button onClick={() => setTheme("light")}>Light</button>
      <button onClick={() => setTheme("dark")}>Dark</button>
      <button onClick={() => setTheme("system")}>System</button>
    </div>
  );
}
```

### 2. Add ThemeToggle Component

Display theme switcher in UI:

```typescript
import { ThemeToggle } from "@/components/ThemeToggle";

// Icon variant (toggles light/dark)
<ThemeToggle 
  size="md" 
  variant="icon"
/>

// Dropdown variant (choose light/dark/system)
<ThemeToggle 
  size="md" 
  variant="dropdown"
  showLabel={true}
/>
```

### 3. Style Components with Dark Mode

Use Tailwind's `dark:` prefix:

```typescript
<div className="bg-white dark:bg-slate-900 text-slate-900 dark:text-white">
  Content
</div>
```

#### Color Mapping

**Light Mode → Dark Mode Colors:**

| Element | Light | Dark |
|---------|-------|------|
| Background | `bg-white` | `dark:bg-slate-900` |
| Surface | `bg-slate-50` | `dark:bg-slate-800` |
| Text Primary | `text-slate-900` | `dark:text-white` |
| Text Secondary | `text-slate-600` | `dark:text-slate-400` |
| Border | `border-slate-200` | `dark:border-slate-700` |
| Hover | `hover:bg-slate-100` | `dark:hover:bg-slate-800` |

## Styling Guidelines

### 1. All UI Components Already Support Dark Mode

All components in `src/components/ui/` have dark mode support:

```typescript
// All these components work in both light and dark modes
<Button />
<Card />
<Input />
<Modal />
<Dropdown />
<Alert />
```

### 2. Create Dark-Mode-Ready Components

Always use the `dark:` prefix for custom components:

```typescript
export const MyComponent = () => (
  <div className="space-y-4">
    <div className="bg-white dark:bg-slate-900 rounded-lg p-4">
      <h2 className="text-slate-900 dark:text-white text-lg font-semibold">
        Title
      </h2>
      <p className="text-slate-600 dark:text-slate-400">
        Description
      </p>
    </div>
    
    <button className="bg-indigo-600 hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 text-white">
      Action
    </button>
  </div>
);
```

### 3. Handle Images and SVGs

Provide dark-mode variants for images:

```typescript
<div className="hidden dark:block">
  <img src="/logo-dark.png" alt="Logo" />
</div>
<div className="block dark:hidden">
  <img src="/logo-light.png" alt="Logo" />
</div>
```

Or use CSS filters:

```typescript
<img 
  src="/logo.png" 
  alt="Logo"
  className="dark:invert"
/>
```

## Implementation Details

### Theme Storage

Theme preference is stored in localStorage:
- Key: `connect-us-theme`
- Values: `'light'`, `'dark'`, or `'system'`
- Persists across sessions

### How It Works

1. **On Mount**: Checks localStorage for saved theme
2. **System Detection**: If `'system'`, uses OS preference
3. **Apply Theme**: Adds `dark` class to `<html>` element
4. **Tailwind**: Applies `dark:` styles when class is present

### Avoiding Hydration Mismatch

Always check `mounted` before rendering theme-dependent content:

```typescript
function ThemeAwareComponent() {
  const { theme, mounted } = useTheme();

  // ✅ GOOD: Check mounted first
  if (!mounted) return <div className="w-10 h-10" />; // Placeholder

  return <div>Theme: {theme}</div>;
}
```

## Color Reference

### Semantic Colors

```
Primary (Action):
  Light: indigo-600, indigo-500
  Dark: indigo-500, indigo-400

Success:
  Light: emerald-600, emerald-500
  Dark: emerald-500, emerald-400

Warning:
  Light: amber-600, amber-500
  Dark: amber-500, amber-400

Danger/Error:
  Light: rose-600, rose-500
  Dark: rose-500, rose-400

Neutral:
  Light: slate-900, slate-600, slate-200, slate-50
  Dark: slate-100, slate-400, slate-700, slate-900
```

### Component Specific

**Cards:**
```
Light: bg-white border-slate-200
Dark: bg-slate-900 border-slate-700
```

**Inputs:**
```
Light: bg-white border-slate-300 text-slate-900
Dark: bg-slate-800 border-slate-600 text-white
```

**Modals/Dialogs:**
```
Light: bg-white text-slate-900
Dark: bg-slate-900 text-white
Overlay: bg-black/50 (same in both)
```

**Buttons:**
```
Primary:
  Light: bg-indigo-600 hover:bg-indigo-700
  Dark: bg-indigo-500 hover:bg-indigo-600

Secondary:
  Light: bg-slate-200 text-slate-900
  Dark: bg-slate-700 text-white
```

## Testing Dark Mode

### Manual Testing

1. **System Preference**: Change OS theme and reload page
2. **Local Storage**: Open DevTools, check `localStorage.getItem('connect-us-theme')`
3. **Quick Test**: 
   ```javascript
   // In console
   document.documentElement.classList.add('dark')     // Enable dark
   document.documentElement.classList.remove('dark')  // Disable dark
   ```

### Testing Checklist

- [ ] Light mode renders correctly
- [ ] Dark mode renders correctly
- [ ] System preference auto-switches
- [ ] Theme selector works
- [ ] No white flash on page load
- [ ] All colors have good contrast
- [ ] Images visible in both modes
- [ ] Mobile dark mode works
- [ ] Dark mode persists on reload
- [ ] Smooth transition between modes

## Browser DevTools

### View Dark Mode in Chrome DevTools

1. Open DevTools (F12)
2. Click ⋮ → More Tools → Rendering
3. Under "Emulate CSS media feature prefers-color-scheme" select:
   - `prefers-color-scheme: light`
   - `prefers-color-scheme: dark`

### Find Missing Dark Styles

In console, check for elements with wrong contrast:

```javascript
const elements = document.querySelectorAll('*');
elements.forEach(el => {
  const styles = getComputedStyle(el);
  const bg = styles.backgroundColor;
  const color = styles.color;
  // Check contrast ratio
});
```

## Common Issues

### Issue: White Flash on Page Load

**Cause**: Theme loaded from localStorage after render

**Solution**: Already handled by next-themes with script injection

### Issue: Hydration Mismatch Error

**Cause**: Server renders light mode, client renders dark

**Solution**: Always check `mounted` and use placeholder:

```typescript
const { theme, mounted } = useTheme();
if (!mounted) return <Skeleton />;
return <div>{/* content */}</div>;
```

### Issue: Images Look Bad in Dark Mode

**Solution**: Provide dark variants or use CSS:

```typescript
<img 
  src="/logo.png" 
  alt="Logo"
  className="dark:invert dark:brightness-110"
/>
```

### Issue: Insufficient Color Contrast

**Solution**: Use darker text in light mode, lighter text in dark:

```typescript
// ❌ BAD - Poor contrast in dark mode
<p className="text-slate-900">Text</p>

// ✅ GOOD - Good contrast in both modes
<p className="text-slate-900 dark:text-white">Text</p>
```

## Customization

### Change Default Theme

```typescript
<ThemeProvider defaultTheme="dark">
  {children}
</ThemeProvider>
```

### Change Storage Key

```typescript
<ThemeProvider storageKey="my-app-theme">
  {children}
</ThemeProvider>
```

### Disable System Preference

```typescript
<NextThemesProvider
  attribute="class"
  defaultTheme="light"
  enableSystem={false}  // Don't use system preference
>
  {children}
</NextThemesProvider>
```

## Performance Optimization

### 1. CSS Class vs Inline Styles

Always use CSS classes (better performance):

```typescript
// ✅ GOOD - CSS class
<div className="dark:bg-slate-900">

// ❌ BAD - Inline styles
<div style={isDark ? { backgroundColor: '#0f172a' } : {}}>
```

### 2. Memoize Theme-Dependent Components

```typescript
const MyComponent = React.memo(() => {
  const { isDark } = useTheme();
  return <div>{/* content */}</div>;
});
```

### 3. Use CSS Variables for Complex Themes

For future multi-theme support:

```css
:root {
  --bg-primary: white;
  --text-primary: black;
}

.dark {
  --bg-primary: #0f172a;
  --text-primary: white;
}
```

```typescript
<div style={{ backgroundColor: 'var(--bg-primary)' }}>
```

## Accessibility

### Contrast Ratios

- **Normal text**: Minimum 4.5:1 ratio (WCAG AA)
- **Large text**: Minimum 3:1 ratio
- **UI components**: Minimum 3:1 ratio

Check with: [WebAIM Contrast Checker](https://webaim.org/resources/contrastchecker/)

### Respecting Preferences

```typescript
// Respect motion preferences
const prefersReducedMotion = window.matchMedia(
  '(prefers-reduced-motion: reduce)'
).matches;

// Use in animations
const duration = prefersReducedMotion ? 0 : 300;
```

## Future Enhancements

1. **More Themes**: Add custom themes (blue, green, etc.)
2. **Schedule Based**: Auto-switch based on time of day
3. **Per-Component**: Different theme per component
4. **Sync Across Tabs**: Sync theme changes across browser tabs
5. **Theme Analytics**: Track which theme users prefer

## References

- [next-themes Documentation](https://github.com/pacocoursey/next-themes)
- [Tailwind Dark Mode](https://tailwindcss.com/docs/dark-mode)
- [WebAIM Contrast Checker](https://webaim.org/resources/contrastchecker/)
- [WCAG Accessibility Standards](https://www.w3.org/WAI/WCAG21/quickref/)
