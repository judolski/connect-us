"use client";

/**
 * Block User Dialog Component
 * Modal for blocking a user with reason selection
 */

import React, { useState } from "react";
import { Modal } from "@/components/ui/Modal";
import { Button } from "@/components/ui/Button";
import { toast } from "@/components/ui/Toast";
import { AlertCircle } from "lucide-react";
import clsx from "clsx";

type BlockReason = "spam" | "harassment" | "inappropriate" | "other";

interface BlockUserDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: (reason: BlockReason) => Promise<void>;
  userName?: string;
  loading?: boolean;
}

const reasonOptions: { value: BlockReason; label: string; description: string }[] = [
  { value: "spam", label: "Spam", description: "Unwanted commercial messages" },
  { value: "harassment", label: "Harassment", description: "Abusive or threatening messages" },
  { value: "inappropriate", label: "Inappropriate", description: "Adult or offensive content" },
  { value: "other", label: "Other", description: "Other reason" },
];

export const BlockUserDialog: React.FC<BlockUserDialogProps> = ({
  isOpen,
  onClose,
  onConfirm,
  userName = "User",
  loading = false,
}) => {
  const [selectedReason, setSelectedReason] = useState<BlockReason>("other");
  const [isConfirming, setIsConfirming] = useState(false);

  const handleConfirm = async () => {
    try {
      setIsConfirming(true);
      await onConfirm(selectedReason);
      toast.success(`${userName} has been blocked`);
      onClose();
    } catch (error) {
      toast.error("Failed to block user");
    } finally {
      setIsConfirming(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Block User"
      size="sm"
    >
      <div className="space-y-4">
        {/* Warning */}
        <div className="flex gap-3 p-3 bg-amber-50 dark:bg-amber-950 rounded-lg">
          <AlertCircle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
          <p className="text-sm text-amber-800 dark:text-amber-200">
            {userName} won't be able to contact you, and you won't see their messages.
          </p>
        </div>

        {/* Reason selection */}
        <div className="space-y-2">
          <p className="text-sm font-medium text-slate-900 dark:text-white">
            Why are you blocking this user?
          </p>
          <div className="space-y-2">
            {reasonOptions.map((option) => (
              <label
                key={option.value}
                className={clsx(
                  "flex items-start gap-3 p-3 border border-slate-200 dark:border-slate-700 rounded-lg cursor-pointer transition-colors",
                  selectedReason === option.value
                    ? "bg-indigo-50 dark:bg-indigo-950 border-indigo-600 dark:border-indigo-400"
                    : "hover:bg-slate-50 dark:hover:bg-slate-800"
                )}
              >
                <input
                  type="radio"
                  name="reason"
                  value={option.value}
                  checked={selectedReason === option.value}
                  onChange={() => setSelectedReason(option.value)}
                  className="mt-1"
                />
                <div>
                  <p className="font-medium text-sm text-slate-900 dark:text-white">
                    {option.label}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {option.description}
                  </p>
                </div>
              </label>
            ))}
          </div>
        </div>

        {/* Actions */}
        <div className="flex gap-2 justify-end pt-4 border-t border-slate-200 dark:border-slate-700">
          <Button
            variant="ghost"
            onClick={onClose}
            disabled={isConfirming || loading}
          >
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={handleConfirm}
            isLoading={isConfirming || loading}
          >
            Block User
          </Button>
        </div>
      </div>
    </Modal>
  );
};

BlockUserDialog.displayName = "BlockUserDialog";
