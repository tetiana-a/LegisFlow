// Original silhouettes on an eight-by-four repeating board.
export function ChessField({ header = false }: { header?: boolean }) {
  const id = header ? "lex-header" : "lex-board";
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      className="pointer-events-none absolute inset-0 h-full w-full"
      style={
        header
          ? { maskImage: "linear-gradient(105deg,transparent 30%,black 98%)" }
          : {}
      }
    >
      <defs>
        <pattern
          id={id}
          width="512"
          height="256"
          patternUnits="userSpaceOnUse"
          x={header ? -12 : 0}
          y={header ? 0 : -20}
        >
          <g fill="#205348" fillOpacity={header ? 0.022 : 0.029}>
            {Array.from({ length: 16 }, (_, i) => (
              <rect
                key={i}
                x={(i % 4) * 128 + (Math.floor(i / 4) % 2) * 64}
                y={Math.floor(i / 4) * 64}
                width="64"
                height="64"
              />
            ))}
          </g>
          <g fill="#164438" fillOpacity={header ? 0.052 : 0.049}>
            {[
              [0, 0, "M19 11h6v6h4v-6h6v6h4v-6h6v12l-5 5v15H24V28l-5-5Z"],
              [
                3,
                0,
                "M18 45Q19 37 29 30L22 33L16 29L28 14L27 8L34 12Q49 15 45 45ZM29 20a2 2 0 1 0 .1 0Z",
              ],
              [
                6,
                0,
                "M22 44L15 19L25 28L32 14L39 28L49 19L42 44ZM12 16a3 3 0 1 0 6 0a3 3 0 1 0-6 0M29 11a3 3 0 1 0 6 0a3 3 0 1 0-6 0M46 16a3 3 0 1 0 6 0a3 3 0 1 0-6 0",
              ],
              [1, 2, "M20 45Q28 37 27 29a9 9 0 1 1 10 0Q36 37 44 45Z"],
              [
                4,
                2,
                "M30 7h4v5h5v4h-5v6q18-10 10 9l-4 13H24l-4-13q-8-19 10-9v-6h-5v-4h5Z",
              ],
              [
                7,
                2,
                "M32 10L37 16L29 27L32 29L39 19Q49 31 37 36L43 44H21L27 36Q13 30 32 10Z",
              ],
            ].map(([x, y, d], i) => (
              <g
                key={i}
                transform={`translate(${Number(x) * 64 + 9.6} ${Number(y) * 64 + 9.6}) ${header ? "scale(.7)" : "translate(7 7) scale(.48)"}`}
              >
                <g
                  className="lex-chess-piece"
                  style={{
                    animationDelay: `-${i * 3.7 + (header ? 2 : 0)}s`,
                    animationDuration: `${18 + (i % 3) * 3}s`,
                  }}
                >
                  <path d={String(d)} fillRule="evenodd" />
                  <path d="M19 46H45L49 53H15Z" />
                </g>
              </g>
            ))}
          </g>
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}
