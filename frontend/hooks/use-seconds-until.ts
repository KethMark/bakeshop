import { useSyncExternalStore } from "react";

function subscribeToSeconds(listener: () => void) {
  const timer = setInterval(listener, 1000);
  return () => clearInterval(timer);
}

// Counts down to a time, in whole seconds
export function useSecondsUntil(time: number) {
  return useSyncExternalStore(
    subscribeToSeconds,
    () => Math.max(0, Math.ceil((time - Date.now()) / 1000)),
    () => 0,
  );
}
