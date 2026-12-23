import { getRun } from "@/lib/runs";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const run = getRun((await params).id);
  return Response.json(run, { status: run ? 200 : 404, headers: { "cache-control": "no-store" } });
}
