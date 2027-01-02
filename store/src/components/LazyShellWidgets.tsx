"use client";

import dynamic from "next/dynamic";
import React, { useEffect, useState } from "react";

const LazyVisualSearchModal = dynamic(
  () => import("./VisualSearchModal").then((m) => m.VisualSearchModal),
  { ssr: false }
);

const LazyDaltonAssist = dynamic(
  () => import("./DaltonAssist").then((m) => m.DaltonAssist),
  { ssr: false }
);

export function LazyShellWidgets() {
  const [mountVisual, setMountVisual] = useState(false);

  useEffect(() => {
    const onOpenVisual = () => setMountVisual(true);
    window.addEventListener("dalton:open-visual-search", onOpenVisual, { once: true });
    return () => window.removeEventListener("dalton:open-visual-search", onOpenVisual);
  }, []);

  return (
    <>
      <LazyDaltonAssist />
      {mountVisual && <LazyVisualSearchModal initialOpen />}
    </>
  );
}
