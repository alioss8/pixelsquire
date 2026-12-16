// Masaüstü pet'in Client ID Metadata Document'ı. client_id isteğin origin'inden üretilir
// (prod: https://pixelsquire-gamma.vercel.app/clients/desktop.json, lokal: http://localhost:3000/...).
import { getPublicOrigin, metadataCorsOptionsRequestHandler } from "mcp-handler";
import { desktopClientMetadata } from "@/lib/oauth-metadata";

export function GET(req: Request) {
  return Response.json(desktopClientMetadata(getPublicOrigin(req)), {
    headers: { "Access-Control-Allow-Origin": "*" },
  });
}

export const OPTIONS = metadataCorsOptionsRequestHandler();
