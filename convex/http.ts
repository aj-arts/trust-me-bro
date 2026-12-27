import { httpRouter } from "convex/server";
import { internal } from "./_generated/api.js";
import { httpAction } from "./_generated/server.js";

const http = httpRouter();

http.route({
  path: "/dashboard",
  method: "GET",
  handler: httpAction(async (ctx, request) => {
    const token = process.env.DASHBOARD_READ_TOKEN;
    if (!token || request.headers.get("Authorization") !== `Bearer ${token}`) {
      return new Response(null, { status: 401 });
    }

    const results = await ctx.runQuery(internal.runs.listForDashboard, {});
    return Response.json(results, { headers: { "Cache-Control": "private, no-store" } });
  }),
});

export default http;
