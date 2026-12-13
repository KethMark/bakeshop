import { DeleteObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import sharp from "sharp";

import {
  productImageBucket,
  productStorage,
} from "../config/product-storage.js";

// Images in the bucket are private; this gives the browser a link valid for
// expiresIn seconds (1 hour by default)
export function productImageUrl(key: string, expiresIn = 3600) {
  return getSignedUrl(
    productStorage,
    new GetObjectCommand({ Bucket: productImageBucket, Key: key }),
    { expiresIn },
  );
}

// Converts an uploaded photo to WebP, or says why it can't be used.
// maxEdge shrinks it to fit that many pixels on its longer side (smaller
// photos are left as they are); photos for Claude use it to cost fewer tokens.
export async function toProductWebp(
  file: Buffer,
  maxEdge?: number,
): Promise<{ bytes: Buffer } | { status: 415 | 422; message: string }> {
  try {
    const image = sharp(file, { limitInputPixels: 24_000_000 });
    const { format } = await image.metadata();

    if (!["jpeg", "png", "webp"].includes(format ?? "")) {
      return { status: 415, message: "Choose a JPEG, PNG, or WebP image." };
    }

    const oriented = image.autoOrient();
    const sized = maxEdge
      ? oriented.resize(maxEdge, maxEdge, { fit: "inside", withoutEnlargement: true })
      : oriented;
    return { bytes: await sized.webp().toBuffer() };
  } catch {
    return {
      status: 422,
      message: "The image could not be read or exceeds 24 megapixels.",
    };
  }
}

// Removes an image from storage; a failure is logged, not thrown
export function deleteProductImage(key: string) {
  return productStorage
    .send(new DeleteObjectCommand({ Bucket: productImageBucket, Key: key }))
    .catch((cause) => {
      console.error("Could not remove product image", key, cause);
    });
}
