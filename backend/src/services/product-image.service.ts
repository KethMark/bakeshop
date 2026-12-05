import { GetObjectCommand } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import {
  productImageBucket,
  productStorage,
} from "../config/product-storage.js";

// Product images are private; this gives the browser a link valid for 1 hour
export function productImageUrl(key: string) {
  return getSignedUrl(
    productStorage,
    new GetObjectCommand({ Bucket: productImageBucket, Key: key }),
    { expiresIn: 3600 },
  );
}