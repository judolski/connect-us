/**
 * Dropdown menu component
 */

import React, { useState, useRef, useEffect } from "react";
import clsx from "clsx";
import { motion, AnimatePresence } from "framer-motion";

export interface DropdownItem {
  label: string;
  icon?: React.ReactNode;
  onClick: () => void;
  variant?: "default" | "destructive";
  divider?: boolean;
}

export interface DropdownProps {
  items: DropdownItem[];
  trigger: React.ReactNode;
  align?: "left" | "right";
}

export const Dropdown: React.FC<DropdownProps> = ({
  items,
  trigger,
  align = "right",
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [isOpen]);

  const handleItemClick = (onClick: () => void) => {
    onClick();
    setIsOpen(false);
  };

  return (
    <div ref={containerRef} className="relative inline-block">
      {/* Trigger */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
      >
        {trigger}
      </button>

      {/* Menu */}
      <AnimatePresence>
        {isOpen && (
          <div
            className={clsx(
              "absolute top-full mt-2 min-w-[200px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg z-50",
              {
                "right-0": align === "right",
                "left-0": align === "left",
              }
            )}
          >
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.15 }}
            >
              {items.map((item, index) => (
                <React.Fragment key={index}>
                  {item.divider && (
                    <div className="border-t border-slate-200 dark:border-slate-700 my-1" />
                  )}
                  <button
                    onClick={() => handleItemClick(item.onClick)}
                    className={clsx(
                      "w-full px-4 py-2 text-left flex items-center gap-3 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors",
                      {
                        "text-slate-900 dark:text-white": item.variant === "default",
                        "text-rose-600 dark:text-rose-400": item.variant === "destructive",
                      },
                      index === 0 && "rounded-t-lg",
                      index === items.length - 1 && "rounded-b-lg"
                    )}
                  >
                    {item.icon && <span className="w-4 h-4">{item.icon}</span>}
                    <span className="text-sm font-medium">{item.label}</span>
                  </button>
                </React.Fragment>
              ))}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};

Dropdown.displayName = "Dropdown";
