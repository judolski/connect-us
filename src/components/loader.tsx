"use client";

import React from "react";
import clsx from "clsx";

export type LoaderType = "chat-list" | "chat" | "profile" | "line" | "card";

const Bone = ({ className = "" }: { className?: string }) => (
  <div
    className={clsx(
      "skeleton-shimmer bg-slate-200/80 dark:bg-slate-800 rounded-xl",
      className
    )}
  />
);

const ChatListSkeleton = () => {
  const rows = [
    { nameW: "w-32", msgW: "w-48", badge: true },
    { nameW: "w-40", msgW: "w-56", badge: false },
    { nameW: "w-28", msgW: "w-40", badge: true },
    { nameW: "w-36", msgW: "w-52", badge: false },
    { nameW: "w-44", msgW: "w-36", badge: false },
    { nameW: "w-32", msgW: "w-48", badge: false },
    { nameW: "w-36", msgW: "w-44", badge: false },
    { nameW: "w-28", msgW: "w-52", badge: false },
  ];

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-white dark:bg-slate-900">
      {/* Header */}
      <div className="shrink-0 px-4 sm:px-6 py-4 border-b border-slate-200/80 dark:border-slate-800 flex items-center justify-between">
        <div className="space-y-2">
          <Bone className="h-6 w-24 rounded-lg" />
          <Bone className="h-3 w-32 rounded-md" />
        </div>
        <div className="flex items-center gap-2">
          <Bone className="w-9 h-9 rounded-xl" />
          <Bone className="w-9 h-9 rounded-xl" />
        </div>
      </div>

      {/* Conversation Rows */}
      <div className="flex-1 overflow-hidden divide-y divide-slate-100 dark:divide-slate-800/80">
        {rows.map((row, idx) => (
          <div
            key={idx}
            className="px-4 sm:px-6 py-3.5 flex items-center gap-3.5"
          >
            <Bone className="w-12 h-12 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="flex items-center justify-between gap-3">
                <Bone className={clsx("h-4 rounded-md", row.nameW)} />
                <Bone className="h-3 w-12 rounded-md shrink-0" />
              </div>
              <div className="flex items-center justify-between gap-3">
                <Bone className={clsx("h-3 rounded-md max-w-full", row.msgW)} />
                {row.badge && (
                  <Bone className="w-5 h-5 rounded-full shrink-0" />
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const ChatSkeleton = () => {
  const bubbles = [
    { mine: false, w: "w-56", h: "h-11" },
    { mine: true, w: "w-64", h: "h-14" },
    { mine: false, w: "w-44", h: "h-10" },
    { mine: false, w: "w-60", h: "h-36" },
    { mine: true, w: "w-52", h: "h-11" },
    { mine: true, w: "w-40", h: "h-10" },
    { mine: false, w: "w-64", h: "h-14" },
  ];

  return (
    <div className="flex flex-col flex-1 min-h-0 w-full bg-white dark:bg-slate-900">
      {/* Header */}
      <div className="shrink-0 w-full border-b border-slate-200/80 dark:border-slate-800 px-3 sm:px-4 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <Bone className="w-8 h-8 rounded-xl" />
          <Bone className="w-10 h-10 rounded-full" />
          <div className="space-y-1.5">
            <Bone className="h-4 w-28 rounded-md" />
            <Bone className="h-3 w-16 rounded-md" />
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <Bone className="w-8 h-8 rounded-xl" />
          <Bone className="w-8 h-8 rounded-xl" />
          <Bone className="w-8 h-8 rounded-xl" />
          <Bone className="w-8 h-8 rounded-xl" />
        </div>
      </div>

      {/* Messages Area */}
      <div className="flex-1 overflow-hidden px-3 sm:px-6 py-4 space-y-4 bg-slate-50/60 dark:bg-slate-950/40">
        <div className="flex justify-center">
          <Bone className="h-6 w-28 rounded-full" />
        </div>
        {bubbles.map((b, idx) => (
          <div
            key={idx}
            className={clsx("flex w-full", b.mine ? "justify-end" : "justify-start")}
          >
            <div
              className={clsx(
                "skeleton-shimmer rounded-2xl max-w-[80%]",
                b.w,
                b.h,
                b.mine
                  ? "bg-indigo-200/70 dark:bg-indigo-900/40 rounded-br-sm"
                  : "bg-slate-200/80 dark:bg-slate-800 rounded-bl-sm"
              )}
            />
          </div>
        ))}
      </div>

      {/* Composer */}
      <div className="shrink-0 flex items-center gap-2 p-2.5 pb-safe border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900">
        <Bone className="w-10 h-10 rounded-xl shrink-0" />
        <Bone className="h-10 flex-1 rounded-2xl" />
        <Bone className="w-10 h-10 rounded-xl shrink-0" />
      </div>
    </div>
  );
};

const ProfileSkeleton = () => (
  <div className="flex-1 overflow-y-auto bg-white dark:bg-slate-900">
    {/* Gradient Banner */}
    <div className="h-32 sm:h-36 bg-gradient-to-br from-indigo-500/30 to-violet-500/30 dark:from-indigo-950/80 dark:to-violet-950/80" />

    <div className="max-w-lg mx-auto px-5 pb-8">
      {/* Overlapping Avatar */}
      <div className="flex flex-col items-center -mt-12 mb-6 space-y-3">
        <div className="p-1 rounded-full bg-white dark:bg-slate-900 shadow-lg">
          <Bone className="w-24 h-24 rounded-full" />
        </div>
        <Bone className="h-6 w-40 rounded-lg" />
        <Bone className="h-3.5 w-24 rounded-md" />
      </div>

      {/* Info Cards */}
      <div className="space-y-3">
        {Array.from({ length: 4 }).map((_, idx) => (
          <div
            key={idx}
            className="flex items-center gap-3.5 p-3.5 rounded-2xl border border-slate-200/70 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40"
          >
            <Bone className="w-10 h-10 rounded-xl shrink-0" />
            <div className="flex-1 space-y-2">
              <Bone className="h-2.5 w-20 rounded" />
              <Bone className="h-4 w-44 rounded-md" />
            </div>
          </div>
        ))}
      </div>

      {/* Action Buttons */}
      <div className="mt-6 flex gap-3">
        <Bone className="h-11 flex-1 rounded-xl" />
        <Bone className="h-11 flex-1 rounded-xl" />
      </div>
    </div>
  </div>
);

const CardGridSkeleton = () => (
  <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-white dark:bg-slate-900">
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      {Array.from({ length: 6 }).map((_, idx) => (
        <div
          key={idx}
          className="p-4 border border-slate-200/80 dark:border-slate-800 rounded-2xl space-y-4"
        >
          <div className="flex items-center gap-3">
            <Bone className="w-11 h-11 rounded-full shrink-0" />
            <div className="flex-1 space-y-2">
              <Bone className="h-4 w-3/4 rounded-md" />
              <Bone className="h-3 w-1/2 rounded-md" />
            </div>
          </div>
          <Bone className="h-3 w-full rounded-md" />
          <Bone className="h-3 w-5/6 rounded-md" />
        </div>
      ))}
    </div>
  </div>
);

const Loader = ({ type = "chat-list" }: { type?: LoaderType }) => {
  if (type === "profile") return <ProfileSkeleton />;
  if (type === "chat") return <ChatSkeleton />;
  if (type === "card") return <CardGridSkeleton />;
  return <ChatListSkeleton />;
};

export default Loader;
