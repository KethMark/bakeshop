import { SugarPageHeader } from "@/components/sugar/page-header";
import { SugarChat } from "@/components/sugar/chat";

export default function Page() {
  return (
    <div className="flex h-dvh w-full flex-col">
      <SugarPageHeader />
      <div className="min-h-0 flex-1">
        <SugarChat />
      </div>
    </div>
  );
}
