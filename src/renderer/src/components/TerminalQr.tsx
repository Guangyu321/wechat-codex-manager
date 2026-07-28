interface QrCell {
  x: number;
  y: number;
}

interface QrMatrix {
  cells: QrCell[];
  size: number;
}

const QUIET_ZONE_MODULES = 4;

export function decodeTerminalQr(qrText: string): QrMatrix {
  const lines = qrText.replace(/\r/g, "").split("\n");

  while (lines.length > 0 && lines[0] === "") lines.shift();
  while (lines.length > 0 && lines.at(-1) === "") lines.pop();

  const width = Math.max(1, ...lines.map((line) => Array.from(line).length));
  const height = Math.max(1, lines.length * 2);
  const contentSize = Math.max(width, height);
  const offsetX = QUIET_ZONE_MODULES + Math.floor((contentSize - width) / 2);
  const offsetY = QUIET_ZONE_MODULES + Math.floor((contentSize - height) / 2);
  const cells: QrCell[] = [];

  lines.forEach((line, row) => {
    Array.from(line).forEach((character, column) => {
      const topIsBlack =
        character === "█" ||
        character === "▀" ||
        (!/\s/u.test(character) && character !== "▄");
      const bottomIsBlack =
        character === "█" ||
        character === "▄" ||
        (!/\s/u.test(character) && character !== "▀");

      if (topIsBlack) {
        cells.push({ x: offsetX + column, y: offsetY + row * 2 });
      }

      if (bottomIsBlack) {
        cells.push({ x: offsetX + column, y: offsetY + row * 2 + 1 });
      }
    });
  });

  return {
    cells,
    size: contentSize + QUIET_ZONE_MODULES * 2,
  };
}

export function TerminalQr({ qrText }: { qrText: string }) {
  const { cells, size } = decodeTerminalQr(qrText);

  return (
    <svg
      className="qr-svg"
      data-testid="qr-svg"
      viewBox={`0 0 ${size} ${size}`}
      preserveAspectRatio="xMidYMid meet"
      shapeRendering="crispEdges"
      style={{ aspectRatio: "1 / 1" }}
      role="img"
      aria-label="微信登录二维码"
    >
      <rect width={size} height={size} fill="#fff" />
      {cells.map((cell, index) => (
        <rect
          key={`${cell.x}-${cell.y}-${index}`}
          x={cell.x}
          y={cell.y}
          width="1"
          height="1"
          fill="#000"
        />
      ))}
    </svg>
  );
}
