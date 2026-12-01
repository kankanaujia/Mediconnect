import { ImageResponse } from "next/og";

// App icons for the installable app (PWA), drawn on the fly: /pwa-icon/192, /pwa-icon/512.
const SIZES = [180, 192, 512];

export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size: raw } = await params;
  const size = SIZES.includes(Number(raw)) ? Number(raw) : 192;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #22d3ee, #0e7490)",
        }}
      >
        {/* Same white medical cross as /favicon.svg */}
        <div style={{ position: "relative", width: size * 0.62, height: size * 0.62, display: "flex" }}>
          <div style={{ position: "absolute", left: "30%", top: 0, width: "40%", height: "100%", background: "white" }} />
          <div style={{ position: "absolute", top: "30%", left: 0, height: "40%", width: "100%", background: "white" }} />
        </div>
      </div>
    ),
    {
      width: size,
      height: size,
      headers: { "Cache-Control": "public, max-age=604800, immutable" },
    }
  );
}
