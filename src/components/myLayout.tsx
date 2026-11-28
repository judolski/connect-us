// components/ClientLayout.tsx
"use client";

import { useRouter, usePathname } from "next/navigation";
import { useEffect } from "react";
import BottomNavigation from "./BottomNavigation";
import { useAuthStore } from "@/stores/authStore";
import { ErrorBoundary } from "./ErrorBoundary";
import { usePresence } from "@/hooks/usePresence";
import { useGlobalUnreadSync } from "@/hooks/useGlobalUnreadSync";
import { PullToRefresh } from "./PullToRefresh";
import { CallManager } from "./CallManager";

export default function ClientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { isLoggedIn, authDataValue } = useAuthStore();
  const router = useRouter();
  const pathname = usePathname();

  // Track user online presence while logged in
  usePresence({
    userId: authDataValue?.id ?? null,
    enabled: isLoggedIn(),
  });

  // Track unread badge across the entire app in real time
  useGlobalUnreadSync(authDataValue?.id, isLoggedIn());

  // whitelist for public routes
  const publicRoutes = [
    "/login",
    "/signup",
    "/create-account",
    "/forgot-password",
    "/reset-password",
    "/",
  ];

  useEffect(() => {
    if (!isLoggedIn() && !publicRoutes.includes(pathname)) {
      router.push("/login");
    }
  }, [isLoggedIn, pathname, router]);

  const showBottomNav =
    isLoggedIn() && !pathname.startsWith("/open-chat") && !publicRoutes.includes(pathname);

  return (
    <ErrorBoundary>
      <PullToRefresh>
        <div className="flex-1 flex flex-col min-h-0 h-full overflow-hidden">
          {children}
        </div>
      </PullToRefresh>
      {isLoggedIn() && <CallManager />}
      {showBottomNav && <BottomNavigation />}
    </ErrorBoundary>
  );
}
