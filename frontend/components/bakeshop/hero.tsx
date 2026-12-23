"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { useReducedMotion } from "motion/react";
import {
  IconArrowRight,
  IconCake,
  IconFlame,
  IconDiscount,
  IconHourglass,
  IconMessageChatbot,
  IconMoped,
  IconSparkles,
  IconStarFilled,
} from "@tabler/icons-react";

import { askSugar } from "@/components/sugar/sugar-launcher";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselApi,
} from "@/components/ui/carousel";
import { isNewProduct, type Product } from "@/lib/products";
import { promoDay, type Promo } from "@/lib/promos";
import { cn } from "@/lib/utils";
import { formatPrice, RegularPrice } from "./product-card";
import { ProductImage } from "./product-image";
import { ProductsLink } from "./products-link";
import { Stars } from "./star-rating";

type Slide = {
  key: string;
  label: ReactNode;
  title: ReactNode;
  text: string;
  action: ReactNode;
  art: ReactNode;
};

const primaryButton = cn(
  buttonVariants(),
  "h-11 rounded-full bg-brand-caramel px-6 text-[15px] font-semibold hover:bg-brand-caramel/90 lg:h-12",
);
const outlineButton = cn(
  buttonVariants({ variant: "outline" }),
  "h-11 rounded-full bg-background px-6 text-[15px] font-semibold text-brand-caramel max-sm:hidden lg:h-12",
);

// The promo banner: the shop's own promos, then slides filled from the menu
// (best sellers, what's new, seasonal treats). They move on by themselves,
// with two shortcuts beside them.
export function Hero({
  products,
  promos,
}: {
  products: Product[];
  promos: Promo[];
}) {
  const slides = [
    ...promos.flatMap((promo) => promoSlide(promo, products) ?? []),
    ...menuSlides(products, promos),
  ];

  return (
    <section
      aria-label="Promotions"
      className="grid gap-3 sm:gap-4 lg:grid-cols-[1fr_20rem]"
    >
      <PromoCarousel slides={slides} />

      <div className="grid h-36 grid-cols-2 gap-3 sm:h-40 sm:gap-4 lg:h-auto lg:grid-cols-1">
        <CustomCakeTile products={products} />
        <SugarTile />
      </div>
    </section>
  );
}

// A promo from the admin Promotions page as a slide, or null while everything
// it promotes is sold out
export function promoSlide(
  promo: Omit<Promo, "startsOn">,
  products: Product[],
): Slide | null {
  const { category, headline, highlight, endsOn } = promo;
  const photo = products.find((product) => product.id === promo.productId);
  const promoted = products.filter(
    (product) =>
      product.stock > 0 &&
      (category ? product.category === category : product === photo),
  );

  if (!photo || promoted.length === 0) return null;

  const cheapest = promoted.reduce((a, b) => (b.price < a.price ? b : a));
  const redAt = highlight ? headline.indexOf(highlight) : -1;
  const button = (
    <>
      {promo.buttonText} <IconArrowRight />
    </>
  );

  return {
    key: `promo-${promo.id}`,
    label: promo.label,
    title:
      redAt === -1 ? (
        headline
      ) : (
        <>
          {headline.slice(0, redAt)}
          <Highlight>{highlight}</Highlight>
          {headline.slice(redAt + highlight.length)}
        </>
      ),
    text: promo.text,
    action: category ? (
      <ProductsLink
        href={`/?category=${category.toLowerCase()}`}
        className={primaryButton}
      >
        {button}
      </ProductsLink>
    ) : (
      <Link href={`/products/${photo.id}`} className={primaryButton}>
        {button}
      </Link>
    ),
    art: (
      <>
        <Glow />
        <Plate product={photo} />
        <PriceTag
          label={promoted.length > 1 ? "From" : "Only"}
          value={cheapest.price}
          sale={cheapest.sale}
          className="top-[16%] right-[8%]"
        />
        {cheapest.sale && (
          <Chip
            icon={<IconDiscount />}
            title={`${cheapest.sale.discount}% off`}
            note={endsOn ? `Until ${promoDay(endsOn)}` : "While it lasts"}
            className="bottom-[16%] left-[6%]"
          />
        )}
      </>
    ),
  };
}

// The automatic slides, without the ones the shop's promos already cover
function menuSlides(products: Product[], promos: Promo[]): Slide[] {
  const inStock = products.filter((product) => product.stock > 0);
  const bestSellers = [...inStock].sort((a, b) => b.sold - a.sold).slice(0, 3);
  const newest = inStock
    .filter((product) => isNewProduct(product, products))
    .filter(
      (product) => !promos.some(({ productId }) => productId === product.id),
    )
    .sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? ""))[0];
  const seasonal = inStock.filter(
    (product) => product.category === "Seasonal",
  );

  const slides: Slide[] = [
    {
      key: "welcome",
      label: "Fresh from Guindulman",
      title: (
        <>
          Baked fresh <Highlight>every morning</Highlight>
        </>
      ),
      text: "Cakes, cupcakes and tarts made by hand, delivered to your door by our own riders.",
      action: (
        <>
          <ProductsLink href="/" className={primaryButton}>
            Shop treats <IconArrowRight />
          </ProductsLink>
          <ProductsLink href="/?sort=sold" className={outlineButton}>
            Best sellers
          </ProductsLink>
        </>
      ),
      art: <WelcomeArt />,
    },
  ];

  if (bestSellers.length > 0) {
    slides.push({
      key: "best-sellers",
      label: (
        <>
          <IconFlame /> Best sellers
        </>
      ),
      title: (
        <>
          Our customers&apos; <Highlight>favorites</Highlight>
        </>
      ),
      text: "The treats people order again and again.",
      action: (
        <ProductsLink href="/?sort=sold" className={primaryButton}>
          Shop best sellers <IconArrowRight />
        </ProductsLink>
      ),
      art: <BestSellersArt products={bestSellers} />,
    });
  }

  if (newest) {
    slides.push({
      key: "new",
      label: (
        <>
          <IconSparkles /> New this week
        </>
      ),
      title: (
        <>
          Say hello to our <Highlight>{newest.name}</Highlight>
        </>
      ),
      text: newest.description,
      action: (
        <Link href={`/products/${newest.id}`} className={primaryButton}>
          Try it <IconArrowRight />
        </Link>
      ),
      art: <NewProductArt product={newest} />,
    });
  }

  if (
    seasonal.length > 0 &&
    !promos.some(({ category }) => category === "Seasonal")
  ) {
    slides.push({
      key: "seasonal",
      label: "Seasonal",
      title: (
        <>
          Seasonal treats <Highlight>are here</Highlight>
        </>
      ),
      text: "Baked for the season and gone when it ends.",
      action: (
        <ProductsLink href="/?category=seasonal" className={primaryButton}>
          See seasonal treats <IconArrowRight />
        </ProductsLink>
      ),
      art: <SeasonalArt products={seasonal} />,
    });
  }

  return slides;
}

// How long each slide shows before the next one
const SLIDE_SECONDS = 6;

function PromoCarousel({ slides }: { slides: Slide[] }) {
  const [api, setApi] = useState<CarouselApi>();
  const [index, setIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [hidden, setHidden] = useState(false);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!api) return;
    const onSelect = () => setIndex(api.selectedScrollSnap());
    api.on("select", onSelect);
    return () => {
      api.off("select", onSelect);
    };
  }, [api]);

  // No moving on while the shop is in a background tab
  useEffect(() => {
    const onVisibility = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", onVisibility);
    return () => document.removeEventListener("visibilitychange", onVisibility);
  }, []);

  const count = slides.length;
  const autoplay = count > 1 && !reduceMotion;
  const paused = hovered || focused || hidden;

  return (
    <Carousel
      setApi={setApi}
      opts={{ loop: true }}
      aria-label="Promotions"
      onPointerEnter={(event) => event.pointerType === "mouse" && setHovered(true)}
      onPointerLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
      }}
      className="overflow-hidden rounded-xl bg-brand-banner"
    >
      <CarouselContent className="ml-0">
        {slides.map((slide, slideIndex) => (
          <CarouselItem
            key={slide.key}
            aria-label={`${slideIndex + 1} of ${count}`}
            className="pl-0"
          >
            <PromoSlide
              slide={slide}
              heading={slideIndex === 0 ? "h1" : "h2"}
              active={slideIndex === index}
            />
          </CarouselItem>
        ))}
      </CarouselContent>

      {count > 1 && (
        <>
          <div className="absolute bottom-4 left-5 flex gap-1.5 md:left-10 lg:bottom-6 lg:left-14">
            {slides.map((slide, barIndex) => (
              <button
                key={slide.key}
                type="button"
                onClick={() => api?.scrollTo(barIndex)}
                aria-label={`Show slide ${barIndex + 1}`}
                aria-current={barIndex === index}
                className={cn(
                  "relative h-1 overflow-hidden rounded-full bg-primary/15 transition-[width] after:absolute after:-inset-y-3 after:inset-x-0",
                  barIndex === index ? "w-12" : "w-7",
                  barIndex < index && "bg-primary",
                )}
              >
                {barIndex === index && (
                  <span
                    // A new key restarts the fill for each slide
                    key={index}
                    onAnimationEnd={() => api?.scrollNext()}
                    style={{
                      animationDuration: `${SLIDE_SECONDS}s`,
                      animationPlayState: paused ? "paused" : "running",
                    }}
                    className={cn(
                      "absolute inset-0 origin-left bg-primary",
                      autoplay && "animate-[promo-progress_linear_forwards]",
                    )}
                  />
                )}
              </button>
            ))}
          </div>

          {/* On phones, swiping moves between slides */}
          <CarouselPrevious className="inset-y-auto right-16 bottom-4 left-auto my-0 size-9 rounded-full border-0 bg-background shadow-sm max-md:hidden lg:bottom-5" />
          <CarouselNext className="inset-y-auto right-5 bottom-4 my-0 size-9 rounded-full border-0 bg-background shadow-sm max-md:hidden lg:bottom-5" />
        </>
      )}
    </Carousel>
  );
}

export function PromoSlide({
  slide,
  heading: Heading,
  active,
}: {
  slide: Slide;
  heading: "h1" | "h2";
  active: boolean;
}) {
  // Text and pictures slide in each time their slide comes up
  const enter = (delay: string) =>
    cn(active && "motion-safe:animate-in motion-safe:fill-mode-both", delay);

  return (
    <div className="relative h-106 overflow-hidden bg-brand-banner sm:h-136 md:h-80 lg:h-90">
      <div
        className={cn(
          "relative z-10 flex flex-col items-start gap-2.5 px-5 pt-5 sm:gap-3 sm:pt-6 md:absolute md:inset-y-0 md:w-[46%] md:justify-center md:pt-0 md:pb-8 md:pl-10 lg:gap-4 lg:pl-14",
          enter("fade-in slide-in-from-bottom-3 duration-500"),
        )}
      >
        <span className="inline-flex items-center gap-1.5 rounded-full bg-background px-3 py-1.5 text-xs font-bold tracking-wide text-brand-accent uppercase shadow-xs [&_svg]:size-3.5">
          {slide.label}
        </span>
        <Heading className="line-clamp-3 text-[1.75rem] leading-[1.1] font-extrabold tracking-tight text-primary md:text-3xl lg:text-[2.5rem]">
          {slide.title}
        </Heading>
        <p className="line-clamp-2 max-w-sm text-sm text-muted-foreground lg:text-[15px]">
          {slide.text}
        </p>
        <div className="flex items-center gap-2.5 pt-1">{slide.action}</div>
      </div>

      <div
        className={cn(
          "absolute inset-x-0 bottom-9 h-42 sm:bottom-10 sm:h-64 md:inset-y-0 md:right-0 md:left-auto md:h-auto md:w-[56%]",
          enter("fade-in slide-in-from-right-4 delay-100 duration-700"),
        )}
      >
        {slide.art}
      </div>
    </div>
  );
}

function Highlight({ children }: { children: ReactNode }) {
  return <span className="text-brand-accent">{children}</span>;
}

// Soft circle behind a slide's pictures
function Glow({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute top-1/2 left-1/2 aspect-square h-[92%] -translate-1/2 rounded-full bg-[#fde0c4]",
        className,
      )}
    />
  );
}

// A big product photo on a white plate, so any photo background looks right
function Plate({ product }: { product: Product }) {
  return (
    <span className="absolute top-1/2 left-1/2 aspect-square h-[84%] -translate-1/2 overflow-hidden rounded-full bg-background shadow-xl shadow-brand-caramel/10">
      <ProductImage src={product.image} alt="" sizes="320px" className="p-[13%]" />
    </span>
  );
}

function Chip({
  icon,
  title,
  note,
  className,
}: {
  icon: ReactNode;
  title: ReactNode;
  note: string;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "absolute z-10 flex items-center gap-2 rounded-xl bg-background py-1.5 pr-3 pl-1.5 text-xs font-semibold whitespace-nowrap text-primary shadow-lg shadow-brand-caramel/10 lg:py-2 lg:text-[13px]",
        className,
      )}
    >
      <span className="flex size-7 items-center justify-center rounded-lg bg-brand-banner text-brand-caramel [&_svg]:size-4">
        {icon}
      </span>
      <span>
        {title}
        <span className="block text-[11px] font-medium text-muted-foreground">
          {note}
        </span>
      </span>
    </div>
  );
}

function PriceTag({
  label,
  value,
  sale,
  className,
}: {
  label: string;
  value: number;
  sale?: Product["sale"];
  className?: string;
}) {
  return (
    <div
      className={cn(
        "absolute z-10 rounded-xl bg-primary px-3 py-1.5 text-base font-bold text-primary-foreground tabular-nums shadow-lg lg:px-3.5 lg:py-2 lg:text-lg",
        className,
      )}
    >
      <span className="block text-[10px] font-medium tracking-wide uppercase opacity-75">
        {label}
      </span>
      {formatPrice(value)}{" "}
      <RegularPrice sale={sale} className="text-inherit opacity-75" />
    </div>
  );
}

function WelcomeArt() {
  return (
    <>
      <Glow className="left-[62%]" />
      {/* Wider than its half on desktop, so it tucks in behind the text */}
      <div className="absolute right-0 bottom-0 aspect-1349/627 w-full md:h-[72%] md:w-auto">
        <ProductImage
          src="/images/whiskly-treats.webp"
          alt=""
          loading="eager"
          sizes="(min-width: 768px) 45vw, 100vw"
          className="object-contain object-bottom-right mix-blend-normal"
        />
      </div>
      <Chip
        icon={<IconMoped />}
        title="Delivered by our riders"
        note="Track your order live"
        className="top-[12%] left-4 md:left-0"
      />
      <Chip
        icon={<IconCake />}
        title="Custom cakes"
        note="Made to order"
        className="top-[12%] right-6 max-md:hidden"
      />
    </>
  );
}

function BestSellersArt({ products }: { products: Product[] }) {
  // The #1 in the middle, #2 on the left and #3 on the right
  const places = [
    "left-1/2 top-[6%] z-10 w-[33%] -translate-x-1/2",
    "left-[4.5%] top-[16%] w-[28.5%] -rotate-6 md:left-[3%] md:w-[30%]",
    "right-[4.5%] top-[16%] w-[28.5%] rotate-6 md:right-[3%] md:w-[30%]",
  ];

  return (
    <>
      <Glow />
      {products.map((product, rank) => (
        <Link
          key={product.id}
          href={`/products/${product.id}`}
          className={cn(
            "absolute max-w-48 rounded-2xl bg-background p-2 shadow-xl shadow-brand-caramel/15 transition-transform outline-none hover:-translate-y-1 focus-visible:ring-3 focus-visible:ring-ring/50 lg:p-2.5",
            places[rank],
          )}
        >
          <span className="absolute -top-2.5 -left-2.5 z-10 flex size-7 items-center justify-center rounded-full border-3 border-brand-banner bg-brand-accent text-xs font-extrabold text-white lg:size-8.5 lg:text-sm">
            {rank + 1}
          </span>
          <span className="relative isolate block aspect-square">
            <ProductImage
              src={product.image}
              alt=""
              sizes="200px"
              className="p-[8%]"
            />
          </span>
          <span className="mt-1 block truncate text-xs font-bold lg:text-sm">
            {product.name}
          </span>
          <span className="mt-0.5 flex items-center justify-between gap-1">
            {product.rating.count > 0 ? (
              <Stars value={product.rating.average} className="[&_svg]:size-2.5 lg:[&_svg]:size-3" />
            ) : (
              <span className="text-[10px] text-muted-foreground lg:text-xs">New to try</span>
            )}
            <span className="text-xs font-bold tabular-nums lg:text-sm">
              {formatPrice(product.price)}
            </span>
          </span>
        </Link>
      ))}
    </>
  );
}

function NewProductArt({ product }: { product: Product }) {
  return (
    <>
      <Plate product={product} />
      <span className="absolute top-[34%] left-[5%] z-10 flex size-18 -rotate-12 flex-col items-center justify-center rounded-full border-3 border-dashed border-white/50 bg-brand-accent text-lg font-extrabold text-white shadow-lg outline-5 outline-brand-accent sm:top-[4%] sm:left-[10%] lg:size-24 lg:text-2xl">
        <span className="text-[9px] font-semibold tracking-widest lg:text-[10px]">
          JUST IN
        </span>
        NEW
      </span>
      <PriceTag label="Only" value={product.price} className="top-[16%] right-[8%]" />
      {product.rating.count > 0 ? (
        <Chip
          icon={<IconStarFilled className="text-brand-star" />}
          title={`${product.rating.average.toFixed(1)} out of 5`}
          note={`${product.rating.count} ${product.rating.count === 1 ? "review" : "reviews"}`}
          className="right-[4%] bottom-[22%]"
        />
      ) : (
        <Chip
          icon={<IconStarFilled className="text-brand-star" />}
          title="No reviews yet"
          note="Be the first to try it"
          className="right-[4%] bottom-[22%]"
        />
      )}
    </>
  );
}

function SeasonalArt({ products }: { products: Product[] }) {
  const [featured] = [...products].sort((a, b) => b.sold - a.sold);
  const lowest = Math.min(...products.map((product) => product.price));

  return (
    <>
      <Glow />
      {/* Sprinkles */}
      {[
        "top-[10%] left-[20%] rotate-12 bg-brand-accent",
        "top-[14%] right-[22%] -rotate-45 bg-amber-500",
        "top-[46%] left-[8%] rotate-45 bg-green-600",
        "bottom-[16%] left-[24%] -rotate-12 bg-brand-caramel",
        "bottom-[24%] right-[12%] rotate-60 bg-brand-accent",
        "top-[38%] right-[6%] -rotate-20 bg-amber-500",
      ].map((sprinkle) => (
        <span
          key={sprinkle}
          aria-hidden="true"
          className={cn("absolute h-1 w-2.5 rounded-full", sprinkle)}
        />
      ))}
      <Plate product={featured} />
      <Chip
        icon={<IconHourglass />}
        title="Limited time"
        note="While the season lasts"
        className="top-[8%] right-[6%]"
      />
      <PriceTag
        label={products.length > 1 ? "From" : "Only"}
        value={lowest}
        className="bottom-[10%] left-[10%]"
      />
    </>
  );
}

function CustomCakeTile({ products }: { products: Product[] }) {
  const [cake] = products
    .filter((product) => product.category === "Cakes")
    .sort((a, b) => b.sold - a.sold);

  return (
    <Link
      href="/custom-cake"
      className="group relative flex flex-col justify-between overflow-hidden rounded-xl bg-brand-caramel p-4 text-white outline-none focus-visible:ring-3 focus-visible:ring-ring/50 lg:p-5"
    >
      <span>
        <span className="block text-[10px] font-semibold tracking-wider uppercase opacity-80 lg:text-xs">
          Custom cakes
        </span>
        <span className="mt-1 block max-w-[60%] text-[15px] leading-tight font-extrabold lg:text-xl">
          Celebrating something?
        </span>
      </span>
      <span className="z-10 inline-flex items-center gap-1 text-xs font-semibold lg:text-sm">
        Design your cake
        <IconArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
      </span>
      {cake && (
        <span className="absolute -top-3 -right-3 size-18 rounded-full bg-background shadow-xl transition-transform group-hover:scale-105 sm:size-22 lg:top-auto lg:-right-4 lg:-bottom-6 lg:size-36">
          <ProductImage src={cake.image} alt="" sizes="144px" className="p-[14%]" />
        </span>
      )}
    </Link>
  );
}

function SugarTile() {
  return (
    <Button
      type="button"
      variant="ghost"
      onClick={() => askSugar("Help me pick a treat")}
      className="group relative h-full flex-col items-start justify-between overflow-hidden rounded-xl bg-brand-accent/10 p-4 text-left whitespace-normal text-brand-accent hover:bg-brand-accent/15 hover:text-brand-accent lg:p-5"
    >
      <span>
        <span className="block text-[10px] font-semibold tracking-wider uppercase opacity-80 lg:text-xs">
          Not sure what to get?
        </span>
        <span className="mt-1 block text-[15px] leading-tight font-extrabold lg:text-xl">
          Ask Sugar
        </span>
      </span>
      <span className="inline-flex items-center gap-1 text-xs font-semibold lg:text-sm">
        <IconMessageChatbot className="size-4" />
        Chat now
      </span>
      <span
        aria-hidden="true"
        className="absolute top-1/2 right-4 flex -translate-y-1/3 flex-col items-end gap-1.5 text-xs font-medium max-lg:hidden"
      >
        <span className="self-start rounded-2xl rounded-bl-sm bg-brand-accent px-3 py-1.5 text-white">
          Something for a birthday?
        </span>
        <span className="rounded-2xl rounded-br-sm bg-background px-3 py-1.5 text-primary shadow-sm">
          I can help you pick 🎂
        </span>
      </span>
    </Button>
  );
}
