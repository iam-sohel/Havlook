/**
 * Conservative normalization for known-broken or non-HTTPS Amazon image URLs.
 *
 * 1. Normalizes `http://` or protocol-relative `//` Amazon image URLs to `https://`.
 * 2. Rewrites broken Amazon rendition paths:
 *      https://m.media-amazon.com/images/W/IMAGERENDERING_<token>/images/I/<file>
 *    to:
 *      https://m.media-amazon.com/images/I/<file>
 *
 * All other URLs are returned unchanged. Normalization is purely
 * syntactic; callers must still handle load failures with a fallback.
 */
const AMAZON_MEDIA_PROTOCOL =
  /^(?:http:)?\/\/((?:m\.media-amazon\.com|images-(?:na|eu|fe)\.ssl-images-amazon\.com)\/.+)$/i;

const AMAZON_BROKEN_RENDITION =
  /^https:\/\/(m\.media-amazon\.com|images-(?:na|eu|fe)\.ssl-images-amazon\.com)\/images\/W\/IMAGERENDERING_[^/]+\/images\/I\/(.+)$/;

export function normalizeProductImageUrl(url: string): string {
  if (typeof url !== "string" || url.length === 0) {
    return url;
  }

  let normalized = url.trim();
  const protocolMatch = normalized.match(AMAZON_MEDIA_PROTOCOL);
  if (protocolMatch) {
    normalized = `https://${protocolMatch[1]}`;
  }

  const renditionMatch = normalized.match(AMAZON_BROKEN_RENDITION);
  if (!renditionMatch) {
    return normalized;
  }

  return `https://${renditionMatch[1]}/images/I/${renditionMatch[2]}`;
}
