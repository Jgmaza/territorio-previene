import type { Metadata, Viewport } from "next";
import { Fraunces, Inter, Source_Sans_3 } from "next/font/google";
import "material-symbols/rounded.css";
import "./globals.css";

const display = Fraunces({
  variable: "--font-display",
  subsets: ["latin"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const sans = Source_Sans_3({
  variable: "--font-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Territorio Previene",
  description:
    "PWA de prevención del riesgo: mapa, plan por zona y recomendaciones QVAC por actor.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: "Territorio Previene",
  },
};

export const viewport: Viewport = {
  themeColor: "#0f3d3a",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body className={`${display.variable} ${sans.variable} ${inter.variable} antialiased`}>
        {children}
      </body>
    </html>
  );
}
