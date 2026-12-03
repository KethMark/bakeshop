"use client";

import { useSyncExternalStore } from "react";

import type { Product } from "@/lib/products";

type Id = Product["id"];

const EMPTY: Id[] = [];
const listeners = new Set<() => void>();
const cache = new Map<string, { raw: string; ids: Id[] }>();

function readIds(key: string): Id[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return EMPTY;

    const cached = cache.get(key);
    if (cached?.raw === raw) return cached.ids; // same array between renders

    const value: unknown = JSON.parse(raw);
    const ids = Array.isArray(value)
      ? value.filter((id): id is Id => Number.isInteger(id))
      : EMPTY;

    cache.set(key, { raw, ids });
    return ids;
  } catch {
    return EMPTY;
  }
}

function writeIds(key: string, ids: Id[]) {
  try {
    localStorage.setItem(key, JSON.stringify(ids));
  } catch {
    // Storage is full or blocked, so there is nothing to remember
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener); // changes from other tabs

  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function useStoredIds(key: string) {
  return useSyncExternalStore(
    subscribe,
    () => readIds(key),
    () => EMPTY,
  );
}

const FAVORITES_KEY = "bakeshop:favorites";
const RECENT_KEY = "bakeshop:recently-viewed";
const MAX_RECENT = 12;

export const useFavoriteIds = () => useStoredIds(FAVORITES_KEY);
export const useRecentIds = () => useStoredIds(RECENT_KEY);

export function toggleFavorite(id: Id) {
  const ids = readIds(FAVORITES_KEY);
  writeIds(
    FAVORITES_KEY,
    ids.includes(id) ? ids.filter((other) => other !== id) : [id, ...ids],
  );
}

export function rememberViewed(id: Id) {
  const ids = readIds(RECENT_KEY);
  if (ids[0] === id) return;

  writeIds(
    RECENT_KEY,
    [id, ...ids.filter((other) => other !== id)].slice(0, MAX_RECENT),
  );
}
