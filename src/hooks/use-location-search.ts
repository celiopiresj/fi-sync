"use client";

import { useSyncExternalStore } from "react";

function subscribe() {
  // The query string of these pages never changes without a full
  // navigation, so there is nothing to subscribe to.
  return () => {};
}

// The current `window.location.search`, "" while rendering on the server.
// Used by the OAuth sign-in/consent pages, which must forward the
// provider's signed query untouched and must not depend on
// useSearchParams' Suspense requirement for that.
export function useLocationSearch(): string {
  return useSyncExternalStore(
    subscribe,
    () => window.location.search,
    () => "",
  );
}
