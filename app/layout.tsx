import "@fontsource/outfit/latin-400.css";
import "@fontsource/outfit/latin-600.css";
import "@fontsource/outfit/latin-800.css";
import "@fontsource/fraunces/latin-900.css";
import "@fontsource/great-vibes/latin-400.css";
import "./style.css";
export const metadata = {
  title: "Tombola d’Oro",
  description:
    "La tombola italiana in compagnia. Crea un tavolo privato e invita la famiglia a giocare.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "Tombola d’Oro" },
};
export const viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#032f27",
  viewportFit: "cover",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="it">
      <body>{children}</body>
    </html>
  );
}
