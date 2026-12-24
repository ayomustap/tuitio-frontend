import { ImageResponse } from "next/og";
import { BRAND } from "@/lib/brand";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: BRAND.ink,
        }}
      >
        <div
          style={{
            width: 84,
            height: 118,
            display: "flex",
            alignItems: "flex-end",
            justifyContent: "center",
            borderRadius: 14,
            background: BRAND.green,
          }}
        >
          <div style={{ width: 40, height: 68, borderRadius: 6, background: BRAND.ink }} />
        </div>
      </div>
    ),
    size,
  );
}
