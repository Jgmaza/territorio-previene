import type { Metadata, Viewport } from "next";
import { Geist_Mono, Inter, Manrope } from "next/font/google";
import "material-symbols/rounded.css";
import "./globals.css";
import { TooltipProvider } from "@/components/ui/tooltip";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

// Titulares (theme MediAgent: display muy pesado). Inter sigue siendo la tipografía de la UI y de los PDF.
const manrope = Manrope({
  variable: "--font-manrope",
  subsets: ["latin"],
  weight: ["600", "700", "800"],
});

// IDs operativos (INM-…, ZI-01).
const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: "Ceiba",
  description:
    "Raíz firme para prevenir antes de reconstruir. PWA de prevención del riesgo para Barranquilla con IA local QVAC.",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/brand/ceiba-favicon.png?v=3", type: "image/png", sizes: "64x64" }],
    shortcut: "/brand/ceiba-favicon.png?v=3",
    apple: "/icons/icon-192.png",
  },
  openGraph: {
    title: "Ceiba",
    description:
      "Raíz firme para prevenir antes de reconstruir. Prevención del riesgo para ciudadanía, monitoreo y campo en Barranquilla.",
    locale: "es_CO",
    type: "website",
  },
  appleWebApp: {
    capable: true,
    title: "Ceiba",
  },
};

export const viewport: Viewport = {
  themeColor: "#1d4ed8",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${inter.variable} ${manrope.variable} ${geistMono.variable}`}>
      <body className="font-sans antialiased">
        <TooltipProvider delayDuration={300}>{children}</TooltipProvider>
      </body>
    </html>
  );
}
