import { deliver } from "../../../lib/mail";
export async function GET(req: Request) {
  if (
    !process.env.CRON_SECRET ||
    req.headers.get("authorization") !== "Bearer " + process.env.CRON_SECRET
  )
    return new Response(null, { status: 401 });
  try {
    return Response.json(await deliver());
  } catch {
    return new Response(null, { status: 503 });
  }
}
