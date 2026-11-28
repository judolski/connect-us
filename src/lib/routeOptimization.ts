/**
 * Route-based code splitting and preloading strategy
 */

/**
 * Routes that should be preloaded for better UX
 * These are routes users are likely to visit next
 */
export const ROUTE_PRELOAD_STRATEGY = {
  "/login": ["/chat-list"], // After login, user likely goes to chat list
  "/chat-list": ["/open-chat", "/profile"], // From chat list, go to chat or profile
  "/open-chat": ["/chat-list"], // From chat, return to list
  "/profile": ["/chat-list"], // From profile, back to chat list
} as const;

/**
 * Get recommended preload routes for current route
 */
export const getPreloadRoutes = (currentRoute: string): readonly string[] => {
  return ROUTE_PRELOAD_STRATEGY[currentRoute as keyof typeof ROUTE_PRELOAD_STRATEGY] || [];
};

/**
 * Prefetch a route
 */
export const prefetchRoute = (route: string) => {
  if (typeof window === "undefined") return;

  const link = document.createElement("link");
  link.rel = "prefetch";
  link.href = route;
  link.as = "script";
  document.head.appendChild(link);
};

/**
 * Preload critical resources
 */
export const preloadCriticalResources = () => {
  if (typeof window === "undefined") return;

  // Preload critical routes
  const criticalRoutes = ["/login", "/chat-list"];
  criticalRoutes.forEach(prefetchRoute);

  // Preload critical fonts
  const link = document.createElement("link");
  link.rel = "preconnect";
  link.href = "https://fonts.googleapis.com";
  document.head.appendChild(link);
};

/**
 * Smart preloading based on user behavior
 */
export const setupSmartPreloading = () => {
  if (typeof window === "undefined") return;

  let currentRoute = window.location.pathname;

  // Listen for route changes (you may need to implement this based on your router)
  const observer = new MutationObserver(() => {
    const newRoute = window.location.pathname;
    if (newRoute !== currentRoute) {
      currentRoute = newRoute;
      const preloadRoutes = getPreloadRoutes(currentRoute);
      preloadRoutes.forEach(prefetchRoute);
    }
  });

  observer.observe(document.body, {
    attributes: true,
    subtree: true,
    attributeFilter: ["data-route"],
  });
};
