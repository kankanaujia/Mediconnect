import { ImageResponse } from "next/og";

// App icons for the installable app (PWA), drawn on the fly: /pwa-icon/192, /pwa-icon/512.
const SIZES = [180, 192, 512];

// Same stethoscope-and-plus logo as /favicon.svg, with square corners (phones round them).
const ICON_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"> <defs> <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"> <stop offset="0" stop-color="#22d3ee"/> <stop offset="1" stop-color="#0e7490"/> </linearGradient> </defs> <rect width="64" height="64" fill="url(#g)"/> <g fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"> <path d="M14 15v10a8 8 0 0 0 16 0V15"/> <path d="M22 33v5a10 10 0 0 0 20 0v-3"/> </g> <circle cx="14" cy="14" r="2.4" fill="#fff"/> <circle cx="30" cy="14" r="2.4" fill="#fff"/> <circle cx="42" cy="31" r="5.5" fill="#fff"/> <circle cx="42" cy="31" r="2.2" fill="#0e7490"/> <path d="M46.5 7h5v6h6v5h-6v6h-5v-6h-6v-5h6z" fill="#fff"/> </svg>`;
const ICON_DATA_URL = `data:image/svg+xml;base64,${Buffer.from(ICON_SVG).toString("base64")}`;

export async function GET(_req: Request, { params }: { params: Promise<{ size: string }> }) {
  const { size: raw } = await params;
  const size = SIZES.includes(Number(raw)) ? Number(raw) : 192;

  return new ImageResponse(
    (
      // eslint-disable-next-line @next/next/no-img-element -- ImageResponse draws plain <img> only
      <img src={ICON_DATA_URL} width={size} height={size} alt="" />
    ),
    {
      width: size,
      height: size,
      headers: { "Cache-Control": "public, max-age=604800, immutable" },
    }
  );
}
