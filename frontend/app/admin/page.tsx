import { BakePlan } from "@/components/dashboard/bake-plan";
import { ChartAreaInteractive } from "@/components/dashboard/chart-area-interactive";
import { RecentOrders } from "@/components/dashboard/recent-orders";
import { SectionCards } from "@/components/dashboard/section-cards";
import { TopProducts } from "@/components/dashboard/top-products";

const page = () => {
  return (
    <div className="flex flex-1 flex-col">
      <div className="@container/main flex flex-1 flex-col gap-2">
        <div className="flex flex-col gap-4 py-4 md:gap-6 md:py-6">
          <SectionCards />
          <BakePlan />
          <div className="px-4 lg:px-6">
            <ChartAreaInteractive />
          </div>
          <div className="grid grid-cols-1 gap-4 px-4 lg:grid-cols-2 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:px-6">
            <RecentOrders />
            <TopProducts />
          </div>
        </div>
      </div>
    </div>
  );
};

export default page;
