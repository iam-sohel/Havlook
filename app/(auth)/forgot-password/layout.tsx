import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Reset password • HavLook",
  description: "Reset your HavLook account password securely.",
};

export default function ForgotPasswordLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
