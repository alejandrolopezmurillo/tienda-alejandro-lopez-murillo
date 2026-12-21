import { POST as shop } from "./app/api/shop/route";
import { POST as webhook } from "./app/api/webhook/route";
import { GET as notify } from "./app/api/notifications/route";
import { deliver } from "./lib/mail";
export default {
  async fetch(request: Request) {
    const path = new URL(request.url).pathname;
    if (path === "/api/shop" && request.method === "POST") return shop(request);
    if (path === "/api/webhook" && request.method === "POST")
      return webhook(request);
    if (path === "/api/notifications" && request.method === "GET")
      return notify(request);
    return new Response(null, { status: 404 });
  },
  async scheduled() {
    if (process.env.RESEND_API_KEY && process.env.SUPABASE_SERVICE_ROLE_KEY)
      await deliver();
  },
};
