export function GET() {
  return Response.json(
    { status: "ok", service: "monetra" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
