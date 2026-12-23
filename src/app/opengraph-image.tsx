import { ImageResponse } from "next/og";

export const alt = "MyCircle — Find your people, right around the corner";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", padding: 72, background: "#171824", color: "#f6f5ff", fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16, color: "#c0f477", fontSize: 27, fontWeight: 700 }}>
        <svg width="64" height="64" viewBox="0 0 64 64"><g fill="none" stroke="#f6f5ff" strokeWidth="4" strokeLinecap="round"><path d="M32 32 14 14M32 32 50 14M32 32 32 53"/></g><circle cx="14" cy="14" r="7" fill="#c0f477"/><circle cx="50" cy="14" r="7" fill="#ff879a"/><circle cx="32" cy="53" r="7" fill="#a99cff"/><circle cx="32" cy="32" r="11" fill="#f6f5ff"/></svg>
        MYCIRCLE
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
        <div style={{ color: "#a99cff", fontSize: 20, fontWeight: 700, letterSpacing: 4 }}>YOUR NEIGHBORHOOD, YOUR PEOPLE</div>
        <div style={{ maxWidth: 980, fontSize: 72, fontWeight: 700, lineHeight: 1.08 }}>Find your people, right around the corner.</div>
        <div style={{ color: "#aaaaba", fontSize: 27 }}>Local circles for the things you love.</div>
      </div>
      <div style={{ display: "flex", color: "#c0f477", fontSize: 19 }}>Meet nearby. Find your circle. Make it yours.</div>
    </div>,
    size,
  );
}
