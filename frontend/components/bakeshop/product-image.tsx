import Image, { type ImageProps } from "next/image";

import { cn } from "@/lib/utils";

type ProductImageProps = Pick<
  ImageProps,
  "src" | "alt" | "sizes" | "className" | "loading"
>;

// Product photos are short-lived signed links from our storage bucket. Vercel's
// image optimizer can't fetch them (it fails with
// OPTIMIZED_EXTERNAL_IMAGE_REQUEST_UNAUTHORIZED), and each new signature would
// be a new cache entry anyway, so the browser loads them directly. They are
// already WebP and sized when uploaded.
export function ProductImage({ alt, className, ...props }: ProductImageProps) {
  return (
    <Image
      fill
      unoptimized
      alt={alt}
      className={cn("object-contain mix-blend-multiply", className)}
      {...props}
    />
  );
}
