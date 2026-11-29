import { Prisma } from "@/generated/prisma/client";
import { type NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { StoreError } from "./errors";

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });

export async function input<T extends z.ZodType>(request: NextRequest, schema: T): Promise<z.infer<T>> {
  if (!request.headers.get("content-type")?.toLowerCase().startsWith("application/json")) {
    throw new StoreError(415, "Send data as JSON.");
  }
  let payload: unknown;
  try { payload = await request.json(); }
  catch { throw new StoreError(400, "Invalid JSON."); }
  return schema.parse(payload);
}

export function query(request: NextRequest) {
  return Object.fromEntries(request.nextUrl.searchParams);
}

type RouteContext = { params: Promise<Record<string, string>> };
type Handler = (request: NextRequest, context: RouteContext) => Promise<Response>;

export function endpoint(handler: Handler): Handler {
  return async (request, context) => {
    try {
      if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
        const origin = request.headers.get("origin");
        const host = request.headers.get("host") ?? request.nextUrl.host;
        if (request.headers.get("sec-fetch-site") === "cross-site" || (origin && URL.parse(origin)?.host !== host)) {
          throw new StoreError(403, "Request origin is not allowed.");
        }
      }
      return await handler(request, context);
    } catch (error) {
      if (error instanceof StoreError) return json({ error: error.message }, error.status);
      if (error instanceof z.ZodError) {
        const issue = error.issues[0];
        return json({ error: issue.path.length ? `${issue.path.join(".")}: ${issue.message}` : issue.message }, 400);
      }
      if (error instanceof Prisma.PrismaClientKnownRequestError) {
        if (error.code === "P2002") return json({ error: "An account with that email already exists." }, 409);
        if (error.code === "P2025" || error.code === "P2003") return json({ error: "The requested record is unavailable." }, 404);
        if (error.code === "P2034" || error.code === "P2028") return json({ error: "The store is busy. Please try again." }, 409);
      }
      console.error("Store API error", error instanceof Error ? error.name : "unknown");
      return json({ error: "Something went wrong. Please try again." }, 500);
    }
  };
}

