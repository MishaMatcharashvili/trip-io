"use client";

import { useRouter } from "next/navigation";
import { Popup } from "./popup";

// A stop as a popup over the screen it was opened from.
//
// Closing is going back. The popup is a route (@modal, an intercepting route),
// so the address was /place/… while it was open: back returns to the screen it
// covered, with that screen as it was left, and forward reopens it.
//
// It is the layout of the intercepted route, so the frame is drawn once and
// stays while the stop inside it loads and then arrives.

export function PlaceModal({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  return (
    <Popup label="Stop" onClose={() => router.back()}>
      {children}
    </Popup>
  );
}
