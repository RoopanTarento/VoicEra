"use client";

import { RequirePermission } from "@/components/PermissionsProvider";
import { TryFlow } from "@/components/try/TryFlow";

/** The Package Builder inside the sandbox: the landing page's builder, saved straight to Agents. */
export default function PackageBuilderPage() {
  return (
    <RequirePermission permission="agents:write" what="build agents">
      <TryFlow mode="workspace" />
    </RequirePermission>
  );
}
