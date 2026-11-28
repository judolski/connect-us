"use client";

import React, { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { MessageSquare, User } from "lucide-react";
import clsx from "clsx";
import { useChatStore } from "@/stores/useChatStore";

const menus = [
  { label: "Chats", icon: MessageSquare, url: "/chat-list" },
  { label: "Profile", icon: User, url: "/profile" },
];

const BottomNavigation: React.FC = () => {
  const pathname = usePathname();
  const router = useRouter();
  const [isClient, setIsClient] = useState(false);
  const totalUnreadCount = useChatStore((s) => s.totalUnreadCount);

  useEffect(() => {
    setIsClient(true);
  }, []);

  if (!isClient) return null;

  return (
    <nav
      aria-label="Primary navigation"
      className="shrink-0 w-full bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border-t border-slate-200/80 dark:border-slate-800 px-6 py-2 pb-safe flex justify-around items-center z-40"
    >
      {menus.map((menu) => {
        const Icon = menu.icon;
        const isActive = pathname.startsWith(menu.url);

        return (
          <button
            key={menu.label}
            type="button"
            onClick={() => router.push(menu.url)}
            className={clsx(
              "flex items-center gap-2 px-5 py-2 rounded-full text-sm font-semibold transition-all duration-200 cursor-pointer",
              isActive
                ? "bg-indigo-600 text-white shadow-sm shadow-indigo-500/30"
                : "text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100"
            )}
          >
            <Icon className="w-4 h-4" />
            <span>{menu.label}</span>
            {menu.url === "/chat-list" && totalUnreadCount > 0 && (
              <span
                aria-label={`${totalUnreadCount} unread chats`}
                className={clsx(
                  "min-w-5 h-5 px-1.5 rounded-full text-[11px] font-bold flex items-center justify-center",
                  isActive
                    ? "bg-white text-indigo-600"
                    : "bg-indigo-600 text-white"
                )}
              >
                {totalUnreadCount > 99 ? "99+" : totalUnreadCount}
              </span>
            )}
          </button>
        );
      })}
    </nav>
  );
};

export default BottomNavigation;
