import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ProductImage } from "./product-image";
import { ProductsLink } from "./products-link";

export function Hero() {
  return (
    <section className="grid overflow-hidden rounded-xl bg-brand-banner md:grid-cols-[2fr_3fr] lg:grid-cols-[11fr_14fr]">
      <div className="flex min-h-60 flex-col items-start justify-center gap-6 p-6 sm:p-8 md:min-h-72 md:pr-0 lg:min-h-80 lg:gap-8 lg:pl-16">
        <h1 className="text-3xl leading-tight font-bold text-primary md:text-2xl lg:text-4xl">
          Grab Up to 30% Off On Selected Pastries
        </h1>
        <ProductsLink
          href="/"
          className={cn(
            buttonVariants(),
            "h-12 rounded-full bg-brand-caramel px-8 text-base hover:bg-brand-caramel/90",
          )}
        >
          Buy Now
        </ProductsLink>
      </div>
      <div className="relative aspect-1349/627 md:aspect-auto lg:right-6 xl:right-20">
        <ProductImage
          src="/images/whiskly-promo.png"
          alt=""
          loading="eager"
          sizes="(min-width: 768px) 60vw, 100vw"
          className="object-right-bottom mix-blend-normal"
        />
      </div>
    </section>
  );
}
