"use client";

import { useEffect, useSyncExternalStore } from "react";
import { useSearchParams } from "next/navigation";

const CHANGE = "wallhaze:page-query";
const read = () => window.location.search;
const initial = () => null;

function subscribe(update: () => void) {
  const events = ["popstate", "pageshow", CHANGE];
  events.forEach(name => window.addEventListener(name, update));
  return () => events.forEach(name => window.removeEventListener(name, update));
}

// Read native history on both the Next and vinext clients without suspending
// the server-rendered gallery. No navigation, scroll reset or data fetch on edit.
export function usePageQuery() {
  return useSyncExternalStore(subscribe, read, initial);
}

// Also observe same-path router links, including links between two demos.
export function QueryObserver() {
  const search = useSearchParams().toString();
  useEffect(() => { window.dispatchEvent(new Event(CHANGE)); }, [search]);
  return null;
}

export function replaceQuery(params: URLSearchParams) {
  const url = new URL(window.location.href);
  url.search = params.toString();
  if (url.href === window.location.href) return;
  window.history.replaceState(null, "", url);
  window.dispatchEvent(new Event(CHANGE));
}
