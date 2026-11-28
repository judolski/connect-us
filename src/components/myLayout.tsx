// components/ClientLayout.tsx
"use client";

import { useRouter, usePathname } from "next/navigation";
import { useEffect } from "react";
import BottomNavigation from "./BottomNavigation";
import { useAuthStore } from "@/stores/authStore";
import { ErrorBoundary } from "./ErrorBoundary";
import { usePresence } from "@/hooks/usePresence";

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

  // whitelist for public routes
  const publicRoutes = ["/login", "/signup", "/create-account", "/"];

  useEffect(() => {
    if (!isLoggedIn() && !publicRoutes.includes(pathname)) {
      router.push("/login");
    }
  }, [isLoggedIn, pathname, router]);

  return (
    <ErrorBoundary>
      {children}
      {isLoggedIn() && <BottomNavigation />}
    </ErrorBoundary>
  );
}
