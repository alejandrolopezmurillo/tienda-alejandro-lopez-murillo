export type Product = {
  id: string;
  name: string;
  description: string;
  price: number;
  stock: number;
  image: string;
  sizes: string[];
  active: boolean;
};
export type Line = { id: string; size: string; qty: number };
export type Customer = {
  id: string;
  email: string;
  admin: boolean;
  blocked: boolean;
};
export type Order = {
  id: string;
  owner: string;
  total: number;
  status: string;
  fulfillment?: "preparing" | "shipped" | "delivered";
  tracking?: string;
  items: (Line & { name: string; price: number })[];
  created_at: string;
  address?: unknown;
};
export const seed: Product[] = [
  [
    "Alpine Shell",
    "Chaqueta impermeable de tres capas en gris glaciar. Capucha ajustable, costuras selladas y cremalleras estancas.",
    249_000,
  ],
  [
    "Polar Down",
    "Plumífero negro con capucha envolvente y aislamiento térmico para el frío intenso.",
    299_000,
  ],
  [
    "Summit Pro",
    "Cortavientos naranja de tejido ripstop. Ligero, compacto y resistente al viento.",
    189_000,
  ],
  [
    "Terra Cargo",
    "Pantalón técnico verde oliva de corte amplio con bolsillos de gran capacidad.",
    129_000,
  ],
  [
    "Ridge Pack",
    "Mochila técnica negra de 24 litros con cordón elástico frontal y respaldo acolchado.",
    99_000,
  ],
].map(([name, description, price], i) => ({
  id: String(i + 1),
  name: String(name),
  description: String(description),
  price: Number(price) * 100,
  stock: 20,
  image: "/p" + i + ".webp",
  sizes: i === 4 ? ["Única"] : ["XS", "S", "M", "L", "XL"],
  active: true,
}));
export function money(n: number) {
  return (
    new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      minimumFractionDigits: n % 100 ? 2 : 0,
    }).format(n / 100) + " COP"
  );
}
