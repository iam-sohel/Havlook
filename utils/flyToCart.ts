"use client";

type CartFlightOptions = {
  imageUrl: string;
};

const CART_TARGET_SELECTOR = "[data-havlook-cart-target]";
const PRODUCT_IMAGE_SELECTOR = "[data-havlook-product-image]";

/**
 * Progressive enhancement only: the cart mutation has already succeeded
 * before this function is called. Any animation failure is intentionally
 * swallowed so it can never affect the cart transaction or its feedback.
 */
export function flyProductImageToCart({ imageUrl }: CartFlightOptions): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  if (!imageUrl || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  if (typeof Element.prototype.animate !== "function") return;

  const source = document.querySelector<HTMLImageElement>(PRODUCT_IMAGE_SELECTOR);
  if (!source) return;

  const sourceRect = source.getBoundingClientRect();
  if (sourceRect.width < 2 || sourceRect.height < 2) return;

  const targets = Array.from(
    document.querySelectorAll<HTMLElement>(CART_TARGET_SELECTOR),
  ).filter((element) => {
    const rect = element.getBoundingClientRect();
    const style = window.getComputedStyle(element);
    return (
      rect.width > 0 &&
      rect.height > 0 &&
      style.display !== "none" &&
      style.visibility !== "hidden" &&
      Number(style.opacity) > 0
    );
  });

  if (!targets.length) return;

  const sourceX = sourceRect.left + sourceRect.width / 2;
  const sourceY = sourceRect.top + sourceRect.height / 2;
  const target = targets
    .map((element) => {
      const rect = element.getBoundingClientRect();
      const x = rect.left + rect.width / 2;
      const y = rect.top + rect.height / 2;
      return { element, x, y, distance: Math.hypot(x - sourceX, y - sourceY) };
    })
    .sort((a, b) => a.distance - b.distance)[0];

  if (!target) return;

  const image = document.createElement("img");
  image.src = source.currentSrc || source.src || imageUrl;
  image.alt = "";
  image.setAttribute("aria-hidden", "true");
  image.decoding = "async";

  const size = Math.min(112, Math.max(56, Math.min(sourceRect.width, sourceRect.height) * 0.42));
  const startX = sourceX - size / 2;
  const startY = sourceY - size / 2;
  const deltaX = target.x - sourceX;
  const deltaY = target.y - sourceY;

  Object.assign(image.style, {
    position: "fixed",
    zIndex: "1600",
    left: `${startX}px`,
    top: `${startY}px`,
    width: `${size}px`,
    height: `${size}px`,
    objectFit: "contain",
    borderRadius: "14px",
    padding: "6px",
    background: "rgba(255,255,255,.96)",
    boxShadow: "0 12px 34px rgba(32,32,32,.22)",
    pointerEvents: "none",
    transformOrigin: "center center",
    willChange: "transform, opacity",
  });

  document.body.appendChild(image);

  let flight: Animation;
  try {
    flight = image.animate(
      [
        { transform: "translate3d(0, 0, 0) scale(1) rotate(0deg)", opacity: 0 },
        { transform: "translate3d(0, 0, 0) scale(1) rotate(0deg)", opacity: 1, offset: 0.08 },
        {
          transform: `translate3d(${deltaX * 0.48}px, ${deltaY * 0.18 - 42}px, 0) scale(.72) rotate(-9deg)`,
          opacity: 1,
          offset: 0.52,
        },
        {
          transform: `translate3d(${deltaX}px, ${deltaY}px, 0) scale(.12) rotate(12deg)`,
          opacity: 0.12,
        },
      ],
      {
        duration: 1000,
        easing: "cubic-bezier(.2,.72,.24,1)",
        fill: "forwards",
      },
    );
  } catch {
    image.remove();
    return;
  }

  void flight.finished
    .then(() => {
      const icon = target.element.querySelector<HTMLElement>(".MuiSvgIcon-root");
      const badge = target.element.querySelector<HTMLElement>(".MuiBadge-badge");

      icon?.animate(
        [
          { transform: "scale(1) rotate(0deg)" },
          { transform: "scale(1.28) rotate(-9deg)", offset: 0.45 },
          { transform: "scale(.94) rotate(5deg)", offset: 0.72 },
          { transform: "scale(1) rotate(0deg)" },
        ],
        { duration: 420, easing: "cubic-bezier(.2,.8,.2,1)" },
      );

      badge?.animate(
        [
          { transform: "scale(1)" },
          { transform: "scale(1.38)" },
          { transform: "scale(1)" },
        ],
        { duration: 360, easing: "cubic-bezier(.2,.8,.2,1)" },
      );
    })
    .catch(() => undefined)
    .finally(() => image.remove());
}
