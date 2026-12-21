import "@fontsource/anton/latin-400.css";
import "@fontsource-variable/inter/index.css";
import "./style.css";
export const metadata = {
  title: "Alejandro López Murillo — Galería 3D",
  description:
    "Prendas técnicas y accesorios de montaña. Explora la colección en 3D.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-CO">
      <body>{children}</body>
    </html>
  );
}
