import { tokenizeElyrian } from "../data/elyrianScript";

interface ElyrianWordProps {
  text: string;
  size?: number;
  color?: string;
}

/** Renders any Elyrian word or phrase in original calligraphic vector glyphs. */
export function ElyrianWord({ text, size = 28, color = "#f3cf7a" }: ElyrianWordProps) {
  const tokens = tokenizeElyrian(text);
  const step = 22;
  const totalWidth = Math.max(24, tokens.length * step + 10);

  return (
    <svg
      width={(totalWidth / 40) * size}
      height={size}
      viewBox={`0 0 ${totalWidth} 40`}
      className="elyrian-svg"
      aria-label={`Elyrian calligraphy for ${text}`}
    >
      {tokens.map((tok, idx) => {
        if (tok === "space") return null;
        return (
          <g key={`${tok.token}-${idx}`} transform={`translate(${idx * step}, 0)`}>
            <path
              d={tok.path}
              fill="none"
              stroke={color}
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {tok.dot && <circle cx={tok.dot[0]} cy={tok.dot[1]} r="2.1" fill={color} />}
          </g>
        );
      })}
    </svg>
  );
}
