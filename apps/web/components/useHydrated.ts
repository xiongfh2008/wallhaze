"use client";

import { useSyncExternalStore } from "react";

const subscribe = () => () => {};
const client = () => true;
const server = () => false;

// Native playback and downloads remain available with scripts disabled.
// Enhanced controls must wait until their listeners are attached.
export function useHydrated() {
  return useSyncExternalStore(subscribe, client, server);
}
