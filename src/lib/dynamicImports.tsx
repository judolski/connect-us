/**
 * Dynamic imports for code splitting
 * Only loads components when needed to reduce initial bundle
 */

import dynamic from "next/dynamic";
import React from "react";

/**
 * Generic loader component for all dynamic imports
 */
const DynamicLoader: React.FC = () => (
  <div className="flex items-center justify-center min-h-screen">
    <div className="flex flex-col items-center gap-4">
      <div className="w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full animate-spin"></div>
      <p className="text-slate-600">Loading...</p>
    </div>
  </div>
);

/**
 * Chat components (heavy, rarely all needed at once)
 */
export const DynamicChatPage = dynamic(
  () => import("@/app/(features)/open-chat/chatPage").then((mod) => mod.default),
  {
    loading: () => <DynamicLoader />,
    ssr: false,
  }
);

/**
 * Modal components (not shown by default)
 */
export const createDynamicComponent = (
  importPath: string,
  componentName: string = "default"
) =>
  dynamic(() =>
    import(importPath).then((mod) => {
      const component = mod[componentName] || mod.default;
      if (!component) {
        throw new Error(
          `Component ${componentName} not found in ${importPath}`
        );
      }
      return { default: component };
    })
  );

/**
 * List of heavy icons to import dynamically
 * (only import commonly used icons directly)
 */
export const HEAVY_ICONS = [
  "Settings",
  "HelpCircle",
  "Lock",
  "Eye",
  "EyeOff",
  "FileText",
  "Image",
  "Video",
  "Volume2",
  "VolumeX",
] as const;
