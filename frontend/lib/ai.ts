import type { UIMessage } from "ai";

export function getMessageText(message: UIMessage): string {
  return message.parts
    .filter((part) => part.type === "text")
    .map((part) => part.text)
    .join("");
}
// Photos sent to Sugar are shrunk to fit 1,000 px. Claude sees a cake just as
// clearly at that size, and it costs about 80% fewer tokens than a phone
// photo, which stays in the chat and is sent again with every reply. Smaller
// photos, and any the browser can't read, are sent as they are.
const MAX_PHOTO_EDGE = 1000;

export async function shrinkPhoto(file: File): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file);
    const scale = MAX_PHOTO_EDGE / Math.max(bitmap.width, bitmap.height);
    if (scale >= 1) {
      bitmap.close();
      return file;
    }

    const canvas = new OffscreenCanvas(
      Math.round(bitmap.width * scale),
      Math.round(bitmap.height * scale),
    );
    const context = canvas.getContext("2d");
    context?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();

    let blob = await canvas.convertToBlob({ type: "image/webp", quality: 0.85 });
    // Browsers that can't write WebP, such as Safari, give a PNG, which is many
    // times bigger. JPEG has no see-through parts, so those turn white.
    if (blob.type !== "image/webp" && context) {
      context.globalCompositeOperation = "destination-over";
      context.fillStyle = "white";
      context.fillRect(0, 0, canvas.width, canvas.height);
      blob = await canvas.convertToBlob({ type: "image/jpeg", quality: 0.85 });
    }
    const extension = blob.type.split("/")[1];
    const name = `${file.name.replace(/\.[^.]*$/, "")}.${extension}`;
    return new File([blob], name, { type: blob.type });
  } catch {
    return file;
  }
}
