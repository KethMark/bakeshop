import Image, { type ImageProps } from "next/image";

import { cn } from "@/lib/utils";

type ProductImageProps = Pick<
  ImageProps,
  "src" | "alt" | "sizes" | "className" | "loading"
>;

export function ProductImage({ alt, className, ...props }: ProductImageProps) {
  return (
    <Image
      fill
      alt={alt}
      className={cn("object-contain mix-blend-multiply", className)}
      {...props}
    />
  );
}
