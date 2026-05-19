import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "./providers";

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  title: "Pokénclos — Jeu idle Pokémon",
  description:
    "Élevez vos Pokémon dans une réserve sereine. Capturez, élevez, craftez et complétez votre Pokédex dans ce jeu idle relaxant.",
  metadataBase: new URL("https://pokenclos.vercel.app"),

  openGraph: {
    title: "Pokénclos",
    description: "Jeu idle Pokémon : capturez, élevez, craftez, complétez votre Pokédex.",
    url: "https://pokenclos.vercel.app",
    siteName: "Pokénclos",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Pokénclos — Jeu idle Pokémon",
      },
    ],
    locale: "fr_FR",
    type: "website",
  },

  twitter: {
    card: "summary_large_image",
    title: "Pokénclos",
    description: "Jeu idle Pokémon : capturez, élevez, craftez.",
    images: ["/og-image.png"],
  },

  icons: {
    icon: "/favicon.ico",
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
