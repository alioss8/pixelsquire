import { getPublicOrigin, metadataCorsOptionsRequestHandler } from "mcp-handler";
import { protectedResourceMetadata } from "@/lib/oauth-metadata";

const cors = { "Access-Control-Allow-Origin": "*" };

export function GET(req: Request) {
  return Response.json(protectedResourceMetadata(getPublicOrigin(req)), { headers: cors });
}

export const OPTIONS = metadataCorsOptionsRequestHandler();
