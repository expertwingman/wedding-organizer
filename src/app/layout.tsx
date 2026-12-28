import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "WEDDING ORGANIZER | Management Studio",
  description:
    "Wedding Organizer Studio - Kelola proyek wedding, undangan digital, dan QR Wedding Album dalam satu workspace.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body>{children}</body>
    </html>
  );
}
