"use client";

import { useState, type KeyboardEvent, type ReactNode } from "react";
import Image from "next/image";
import { IconChevronLeft, IconChevronRight } from "@tabler/icons-react";

import { Button } from "@/components/ui/button";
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

// A review's photo thumbnails. Tapping one opens the full view, a carousel
// of that review's photos only.
export function ReviewPhotos({ photos, name, caption }: ReviewPhotosProps) {
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(0);

  if (photos.length === 0) return null;

  const count = photos.length;
  const go = (next: number) => setIndex((next + count) % count);

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "ArrowLeft") go(index - 1);
    if (event.key === "ArrowRight") go(index + 1);
  }

  return (
    <>
      <div className="mt-2 flex gap-2">
        {photos.map((photo, photoIndex) => (
          <button
            key={photo}
            type="button"
            onClick={() => {
              setIndex(photoIndex);
              setOpen(true);
            }}
            aria-label={`Open photo ${photoIndex + 1} of ${count} from ${name}`}
            className="relative size-16 cursor-zoom-in overflow-hidden rounded-md border bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <Image
              src={photo}
              alt=""
              fill
              sizes="64px"
              loading="lazy"
              className="object-cover"
            />
          </button>
        ))}
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          onKeyDown={handleKeyDown}
          className="max-h-[calc(100dvh-1rem)] gap-3 overflow-y-auto border-none bg-black/90 p-4 text-white ring-0 sm:max-w-3xl"
        >
          <DialogTitle className="text-sm font-normal text-white/80 tabular-nums">
            {index + 1} / {count}
            <span className="sr-only"> photos from {name}</span>
          </DialogTitle>

          <div className="flex items-center justify-center gap-2 sm:gap-4">
            {count > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => go(index - 1)}
                aria-label="Previous photo"
                className="shrink-0 rounded-full bg-white/15 text-white hover:bg-white/25 hover:text-white"
              >
                <IconChevronLeft />
              </Button>
            )}

            <div className="flex max-h-[65dvh] min-w-0 items-center justify-center">
              <Image
                src={photos[index]}
                alt={`Photo ${index + 1} of ${count} from ${name}`}
                width={1000}
                height={1000}
                sizes="(min-width: 768px) 640px, 90vw"
                className="max-h-[65dvh] w-auto max-w-full rounded-lg object-contain"
              />
            </div>

            {count > 1 && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => go(index + 1)}
                aria-label="Next photo"
                className="shrink-0 rounded-full bg-white/15 text-white hover:bg-white/25 hover:text-white"
              >
                <IconChevronRight />
              </Button>
            )}
          </div>

          {count > 1 && (
            <div className="flex justify-center gap-2">
              {photos.map((photo, dotIndex) => (
                <button
                  key={photo}
                  type="button"
                  onClick={() => setIndex(dotIndex)}
                  aria-label={`Show photo ${dotIndex + 1}`}
                  aria-current={dotIndex === index}
                  className={cn(
                    "h-2 rounded-full transition-all",
                    dotIndex === index ? "w-6 bg-white" : "w-2 bg-white/35",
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
