export { cn } from "cn"

export function getInitials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((word) => word.charAt(0).toUpperCase())
    .join("");
}

// cmdk filter: an item matches when every typed word is in its keywords
export function matchEveryWord(
  _value: string,
  search: string,
  keywords: string[] = [],
) {
  const text = keywords.join(" ").toLowerCase();
  const words = search.toLowerCase().trim().split(/\s+/);

  return words.every((word) => text.includes(word)) ? 1 : 0;
}
