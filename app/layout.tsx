import type { Metadata, Viewport } from "next";
import { Inter, Sofia_Sans_Extra_Condensed } from "next/font/google";
import "@/components/milo/milo.css";
import "@/components/app/app.css";
import "./globals.css";

// La marca de Belo usa Inter para el texto y Sofia Sans Extra Condensed en mayúsculas para los titulares (ver docs/referencia_marca-belo.md).
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const condensada = Sofia_Sans_Extra_Condensed({ subsets: ["latin"], weight: ["700", "900"], variable: "--font-condensada", display: "swap" });

export const metadata: Metadata = {
  title: "Milo by belo",
  description: "Milo te dice cuánto te va a llegar, cuándo, y si te van a dejar usarlo. Demo del reto Banca agéntica del Hackathon 30X.",
};

export const viewport: Viewport = { themeColor: "#0F0F0F", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${inter.variable} ${condensada.variable}`}>
      <body>{children}</body>
    </html>
  );
}
