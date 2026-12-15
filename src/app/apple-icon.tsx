import { ImageResponse } from "next/og";

// Ícone da tela inicial do iPhone/iPad (o sistema arredonda os cantos sozinho)
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        background: "linear-gradient(135deg, #5b3df5 0%, #8a3ffc 55%, #e8590c 100%)",
      }}
    >
      <svg width="180" height="180" viewBox="0 0 32 32">
        <path
          d="M8.5 25C8.5 18 20 22 20 15.5V6.5"
          fill="none"
          stroke="#fff"
          strokeWidth="3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="8.5" cy="25" r="2.7" fill="#fff" />
        <path d="M20.6 5.6h5.9l-1.7 2.8 1.7 2.8h-5.9z" fill="#fff" />
      </svg>
    </div>,
    size,
  );
}
