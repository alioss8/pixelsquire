import { getPublicOrigin, metadataCorsOptionsRequestHandler } from "mcp-handler";
import { authorizationServerMetadata } from "@/lib/oauth-metadata";

const cors = { "Access-Control-Allow-Origin": "*" };

export function GET(req: Request) {
  return Response.json(authorizationServerMetadata(getPublicOrigin(req)), { headers: cors });
}

export const OPTIONS = metadataCorsOptionsRequestHandler();
