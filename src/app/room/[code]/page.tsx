import { Suspense } from "react";
import { RoomClient } from "@/components/RoomClient";

function RoomLoadingFallback() {
  return (
    <div className="pablo-backdrop flex min-h-screen items-center justify-center text-sm font-bold text-[var(--theme-primary-ink)]">
      جاري تحميل غرفة بابلو...
    </div>
  );
}

export default function RoomPage() {
  return (
    <Suspense fallback={<RoomLoadingFallback />}>
      <RoomClient />
    </Suspense>
  );
}
