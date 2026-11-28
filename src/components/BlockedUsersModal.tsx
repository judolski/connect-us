"use client";

import React, { useEffect, useState } from "react";
import { X, Ban, ShieldCheck, UserCheck, Loader2 } from "lucide-react";
import api from "@/lib/axios";
import { toast } from "@/components/ui/Toast";

interface BlockedItem {
  _id: string;
  blockedUserId: {
    _id: string;
    id?: string;
    firstName: string;
    lastName: string;
    phoneNumber?: string;
    email?: string;
    profileImage?: string | null;
  };
  reason?: string;
  createdAt: string;
}

interface BlockedUsersModalProps {
  isOpen: boolean;
  onClose: () => void;
  onUnblockContact?: (userId: string) => void;
}

export const BlockedUsersModal: React.FC<BlockedUsersModalProps> = ({
  isOpen,
  onClose,
  onUnblockContact,
}) => {
  const [blockedList, setBlockedList] = useState<BlockedItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [unblockingId, setUnblockingId] = useState<string | null>(null);

  const fetchBlocked = async () => {
    setLoading(true);
    try {
      const res = await api.get<{ success: boolean; data: BlockedItem[] }>(
        "/api/users/blocked"
      );
      if (res.data.success && Array.isArray(res.data.data)) {
        setBlockedList(res.data.data);
      }
    } catch {
      toast.error("Failed to fetch blocked users");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchBlocked();
    }
  }, [isOpen]);

  const handleUnblock = async (contactId: string, name: string) => {
    setUnblockingId(contactId);
    try {
      const res = await api.delete(`/api/users/unblock?blockedUserId=${contactId}`);
      if (res.data.success) {
        setBlockedList((prev) =>
          prev.filter((item) => {
            const uid = item.blockedUserId?._id || item.blockedUserId?.id;
            return uid !== contactId && item._id !== contactId;
          })
        );
        toast.success(`${name} has been unblocked`);
        onUnblockContact?.(contactId);
      } else {
        toast.error(res.data.error || "Failed to unblock user");
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.error || "Failed to unblock user");
    } finally {
      setUnblockingId(null);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center sm:p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full sm:max-w-md bg-white dark:bg-slate-900 rounded-t-3xl sm:rounded-3xl shadow-2xl border border-slate-200 dark:border-slate-800 overflow-hidden pb-safe flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center shrink-0">
              <Ban className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-base sm:text-lg text-slate-900 dark:text-white">
                Blocked Contacts
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {blockedList.length}{" "}
                {blockedList.length === 1 ? "contact blocked" : "contacts blocked"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/80 min-h-[200px]">
          {loading ? (
            <div className="flex flex-col items-center justify-center py-12 gap-2 text-slate-400">
              <Loader2 className="w-6 h-6 animate-spin text-indigo-500" />
              <span className="text-xs">Loading blocked contacts...</span>
            </div>
          ) : blockedList.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center px-4 space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <ShieldCheck className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-semibold text-sm text-slate-900 dark:text-white">
                  No Blocked Contacts
                </h4>
                <p className="text-xs text-slate-500 dark:text-slate-400 max-w-xs mt-0.5">
                  Contacts you block will appear here. They won&apos;t be able to send you messages.
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-3">
              {blockedList.map((item) => {
                const user = item.blockedUserId;
                const uid = user?._id || user?.id || item._id;
                const name =
                  [user?.firstName, user?.lastName].filter(Boolean).join(" ") ||
                  "Unknown User";
                const isUnblocking = unblockingId === uid;

                return (
                  <div
                    key={item._id}
                    className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="w-10 h-10 rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 text-white flex items-center justify-center font-bold text-sm shrink-0 overflow-hidden shadow-xs">
                        {user?.profileImage ? (
                          <img
                            src={user.profileImage}
                            alt={name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          name[0]?.toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                          {name}
                        </div>
                        <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {user?.phoneNumber || user?.email || "Blocked"}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isUnblocking}
                      onClick={() => handleUnblock(uid, name)}
                      className="px-3.5 py-1.5 rounded-xl bg-white dark:bg-slate-700 border border-slate-200 dark:border-slate-600 text-slate-700 dark:text-slate-200 hover:bg-emerald-50 hover:text-emerald-700 hover:border-emerald-300 dark:hover:bg-emerald-950/60 dark:hover:text-emerald-300 text-xs font-semibold shadow-2xs transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      {isUnblocking ? "Unblocking..." : "Unblock"}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
