import {
  cpSync,
  copyFileSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { parseEnv } from "node:util";
const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = parseEnv(
  readFileSync(".env.local", "utf8"),
);
if (
  !SUPABASE_PUBLISHABLE_KEY?.startsWith("sb_publishable_") ||
  !SUPABASE_URL?.startsWith("https://")
)
  throw Error("Configura Supabase");
const target = ".next/cloud-assets";
mkdirSync(target, { recursive: true });
cpSync("public", target, { recursive: true });
cpSync(".next/static", target + "/_next/static", { recursive: true });
copyFileSync(".next/server/app/index.html", target + "/index.html");
copyFileSync("app/icon.svg", target + "/icon.svg");
writeFileSync(
  "wrangler.json",
  JSON.stringify(
    {
      name: "alejandro-lopez-murillo-tienda",
      main: "worker.ts",
      compatibility_date: "2025-09-01",
      compatibility_flags: ["nodejs_compat"],
      workers_dev: true,
      preview_urls: false,
      assets: {
        directory: "./.next/cloud-assets",
        run_worker_first: ["/api/*"],
      },
      vars: { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY },
      define: { "process.env.NODE_ENV": '"production"' },
      triggers: { crons: ["*/5 * * * *"] },
      minify: true,
    },
    null,
    2,
  ),
);
