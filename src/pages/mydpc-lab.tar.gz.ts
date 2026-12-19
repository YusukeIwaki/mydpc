import { skillArchive } from "../lib/skill";

export async function GET() {
  return new Response(await skillArchive(), {
    headers: { "Content-Type": "application/gzip" },
  });
}
