import { Suspense } from "react";
import { AuthProvider } from "@/components/AuthProvider";
import { AppSidebar } from "@/components/AppSidebar";
import { WalkthroughProvider } from "@/components/walkthrough";
import { CopilotProvider } from "@/components/copilot/CopilotProvider";
import { DemoBanner } from "@/components/DemoBanner";
import { AppFooter } from "@/components/AppFooter";
import { AdopterStatusBanner, PermissionsProvider } from "@/components/PermissionsProvider";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AuthProvider>
      <PermissionsProvider>
        <WalkthroughProvider>
          <CopilotProvider>
            <DemoBanner />
            <AdopterStatusBanner />
            <div className="flex min-h-screen bg-v-bg">
              <div className="sticky top-0 h-screen shrink-0">
                <Suspense fallback={<div className="h-full w-16 border-r border-v-line bg-v-panel" />}>
                  <AppSidebar />
                </Suspense>
              </div>
              <main className="flex min-w-0 flex-1 flex-col px-[34px] pb-6 pt-[30px]">
                <div className="min-w-0 flex-1">{children}</div>
                <AppFooter />
              </main>
            </div>
          </CopilotProvider>
        </WalkthroughProvider>
      </PermissionsProvider>
    </AuthProvider>
  );
}
