"use client";

import Image from "next/image";

interface BrandLogoProps {
  fontSize?: string;
}

export default function BrandLogo({
  fontSize = "1.5rem",
}: BrandLogoProps) {
  const maxWidth = fontSize === "1.25rem" ? 156 : 210;

  return (
    <Image
      src="/havlook-logo.png"
      alt="HavLook"
      width={1494}
      height={566}
      priority
      style={{
        width: "100%",
        maxWidth: `${maxWidth}px`,
        height: "auto",
        display: "block",
      }}
    />
  );
}
