import { SugarBackButton } from "@/components/sugar/back-button";
import { SugarChat } from "@/components/sugar/chat";

export default function Page() {
  return (
    <div className="relative h-dvh w-full pt-16 lg:pt-0">
      <SugarBackButton />
      <SugarChat />
    </div>
  );
}