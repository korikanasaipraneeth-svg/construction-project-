"use client";

import React, { useEffect, useState } from "react";
import dynamic from "next/dynamic";

const BabyRobotChatBot = dynamic(() => import("./BabyRobotChatBot"), {
  ssr: false,
});

export default function ChatBotLoader() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let activated = false;
    const activate = () => {
      if (activated) return;
      activated = true;
      setReady(true);
    };

    const win = window as Window & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };

    const onInteract = () => activate();
    window.addEventListener("pointerdown", onInteract, { once: true, passive: true });
    window.addEventListener("keydown", onInteract, { once: true, passive: true });

    let idleId: number | undefined;
    let timerId: number | undefined;

    if (typeof win.requestIdleCallback === "function") {
      idleId = win.requestIdleCallback(activate, { timeout: 1200 });
    } else {
      timerId = window.setTimeout(activate, 600);
    }

    return () => {
      window.removeEventListener("pointerdown", onInteract);
      window.removeEventListener("keydown", onInteract);
      if (idleId !== undefined) win.cancelIdleCallback?.(idleId);
      if (timerId !== undefined) window.clearTimeout(timerId);
    };
  }, []);

  if (!ready) return null;
  return <BabyRobotChatBot />;
}
