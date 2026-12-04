/** A one-page PDF drawn from rectangles only, in five layouts, for the demo and the tests: no text, so no font is needed to draw it. */
export function demoDocumentPdf(layout: number): Uint8Array {
  const grey = (level: number, x: number, y: number, w: number, h: number) =>
    `${level} g ${x} ${y} ${w} ${h} re f`;
  const lines = (x: number, top: number, count: number, width: number) =>
    Array.from({ length: count }, (_, i) =>
      grey(0.62, x, top - i * 22, i % 4 === 3 ? width * 0.6 : width, 6),
    );
  const drawings: (() => string[])[] = [
    () => [grey(0.1, 48, 770, 190, 30), ...lines(48, 700, 10, 500), grey(0.15, 380, 120, 167, 34)],
    () => [
      grey(0.1, 48, 770, 120, 24),
      grey(0.1, 520, 776, 24, 24),
      ...[40, 70, 55, 110, 90, 140, 120].map((h, i) => grey(0.35, 60 + i * 28, 500, 18, h)),
      ...lines(48, 440, 8, 500),
    ],
    () => [
      grey(0.1, 48, 780, 160, 16),
      ...lines(48, 730, 6, 230),
      ...lines(310, 730, 6, 230),
      ...lines(48, 560, 12, 500),
    ],
    () => [grey(0.1, 150, 600, 300, 40), ...lines(150, 540, 4, 300), grey(0.45, 380, 200, 120, 50)],
    () => [grey(0.75, 60, 560, 150, 190), ...lines(240, 730, 7, 280), grey(0.1, 240, 580, 120, 20)],
  ];
  const draw = drawings[((layout % drawings.length) + drawings.length) % drawings.length];
  const content = ["1 g 0 0 595 842 re f", ...(draw?.() ?? [])].join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << >> >>",
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
  ];
  let body = "%PDF-1.4\n";
  const offsets = objects.map((object, i) => {
    const at = body.length;
    body += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return at;
  });
  const xref = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const at of offsets) body += `${String(at).padStart(10, "0")} 00000 n \n`;
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return new TextEncoder().encode(body);
}
