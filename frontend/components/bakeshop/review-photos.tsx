"use client";

import { useEffect, useState, type ReactNode } from "react";
import Image from "next/image";

import { Button } from "@/components/ui/button";
import {
  Carousel,
  CarouselContent,
  CarouselItem,
  CarouselNext,
  CarouselPrevious,
  type CarouselApi,
} from "@/components/ui/carousel";
import {
  Dialog,
  DialogContent,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

type ReviewPhotosProps = {
  photos: string[];
  // Whose review, for the alt text: "Ana C."
  name: string;
  // Shown under the photo in the full view: the name, stars and comment
  caption?: ReactNode;
};

const arrowClass =
  "border-none bg-white/15 text-white hover:bg-white/25 hover:text-white";

// A review's photo thumbnails. Tapping one opens the full view, a carousel
// of that review's photos only (swipe, arrows or arrow keys).
export function ReviewPhotos({ photos, name, caption }: ReviewPhotosProps) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);
  const [api, setApi] = useState<CarouselApi>();

  // Keeps the counter and dots on the photo being shown
  useEffect(() => {
    if (!api) return;
    const onSelect = () => setIndex(api.selectedScrollSnap());
    api.on("select", onSelect);
    return () => {
      api.off("select", onSelect);
    };
  }, [api]);

  if (photos.length === 0) return null;

  const count = photos.length;

  return (
    <>
      <div className="mt-2 flex gap-2">
        {photos.map((photo, photoIndex) => (
          <Button
            key={photo}
            type="button"
            variant="outline"
            onClick={() => {
              setIndex(photoIndex);
              setOpen(true);
            }}
            aria-label={`Open photo ${photoIndex + 1} of ${count} from ${name}`}
            className="relative size-16 cursor-zoom-in overflow-hidden rounded-md bg-muted p-0"
          >
            <Image
              src={photo}
              alt=""
              fill
              sizes="64px"
              loading="lazy"
              className="object-cover"
            />
          </Button>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className="max-h-[calc(100dvh-1rem)] gap-3 overflow-y-auto border-none bg-black/90 p-4 text-white ring-0 sm:max-w-3xl [&_[data-slot=dialog-close]]:text-foreground"
        >
          <DialogTitle className="text-sm font-normal text-white/80 tabular-nums">
            {index + 1} / {count}
            <span className="sr-only"> photos from {name}</span>
          </DialogTitle>

          <Carousel
            setApi={setApi}
            opts={{ startIndex: index, loop: true }}
            className={cn(count > 1 && "sm:mx-12")}
          >
            <CarouselContent>
              {photos.map((photo, photoIndex) => (
                <CarouselItem
                  key={photo}
                  className="flex max-h-[65dvh] items-center justify-center"
                >
                  <Image
                    src={photo}
                    alt={`Photo ${photoIndex + 1} of ${count} from ${name}`}
                    width={1000}
                    height={1000}
                    sizes="(min-width: 768px) 640px, 90vw"
                    className="max-h-[65dvh] w-auto max-w-full rounded-lg object-contain"
                  />
                </CarouselItem>
              ))}
            </CarouselContent>
            {count > 1 && (
              <>
                {/* On phones, swiping moves between photos */}
                <CarouselPrevious className={cn(arrowClass, "max-sm:hidden")} />
                <CarouselNext className={cn(arrowClass, "max-sm:hidden")} />
              </>
            )}
          </Carousel>

          {count > 1 && (
            <div className="flex justify-center gap-2">
              {photos.map((photo, dotIndex) => (
                <Button
                  key={photo}
                  type="button"
                  variant="ghost"
                  size="icon-xs"
                  onClick={() => api?.scrollTo(dotIndex)}
                  aria-label={`Show photo ${dotIndex + 1}`}
                  aria-current={dotIndex === index}
                  className={cn(
                    "h-2 rounded-full p-0",
                    dotIndex === index
                      ? "w-6 bg-white hover:bg-white"
                      : "w-2 bg-white/35 hover:bg-white/60",
                  )}
                />
              ))}
            </div>
          )}

          {caption && <div className="text-center text-xs">{caption}</div>}
        </DialogContent>
      </Dialog>
    </>
  );
}
