import { Suspense } from "react";

import { CustomCakePage } from "@/components/custom-cake/custom-cake-page";

export default function Page() {
  return (
    <Suspense>
      <CustomCakePage />
    </Suspense>
  );
}
