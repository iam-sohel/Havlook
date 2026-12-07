import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Create account • HavLook",
  description: "Create a HavLook account to shop products, track orders, and save wishlists.",
};

export default function SignupLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
