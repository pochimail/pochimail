export type TreemapItem = { id: string; value: number };
export type TreemapBox = { id: string; x: number; y: number; width: number; height: number };

type Placed = { id: string; area: number };

function worstRatio(row: Placed[], side: number): number {
  const sum = row.reduce((total, n) => total + n.area, 0);
  const areas = row.map((n) => n.area);
  return Math.max(
    (side * side * Math.max(...areas)) / (sum * sum),
    (sum * sum) / (side * side * Math.min(...areas)),
  );
}

function takeRow(queue: Placed[], side: number): Placed[] {
  const row: Placed[] = [];
  while (queue.length > 0) {
    const next = queue[0] as Placed;
    if (row.length > 0 && worstRatio([...row, next], side) > worstRatio(row, side)) break;
    row.push(next);
    queue.shift();
  }
  return row;
}

type Rect = { x: number; y: number; width: number; height: number };

function placeRow(row: Placed[], rect: Rect): { boxes: TreemapBox[]; rest: Rect } {
  const side = Math.min(rect.width, rect.height);
  const rowArea = row.reduce((sum, n) => sum + n.area, 0);
  const thickness = rowArea / side;
  const horizontal = rect.width >= rect.height;
  let offset = 0;
  const boxes = row.map((node, index) => {
    const length = index === row.length - 1 ? side - offset : (node.area / rowArea) * side;
    const at = offset;
    offset += length;
    return horizontal
      ? { id: node.id, x: rect.x, y: rect.y + at, width: thickness, height: length }
      : { id: node.id, x: rect.x + at, y: rect.y, width: length, height: thickness };
  });
  const rest = horizontal
    ? { x: rect.x + thickness, y: rect.y, width: rect.width - thickness, height: rect.height }
    : { x: rect.x, y: rect.y + thickness, width: rect.width, height: rect.height - thickness };
  return { boxes, rest };
}

export function layoutTreemap(items: TreemapItem[], width: number, height: number): TreemapBox[] {
  const positive = items.filter((item) => item.value > 0).sort((a, b) => b.value - a.value);
  const total = positive.reduce((sum, item) => sum + item.value, 0);
  const queue: Placed[] = positive.map((item) => ({
    id: item.id,
    area: (item.value / total) * width * height,
  }));
  const boxes: TreemapBox[] = [];
  let rect: Rect = { x: 0, y: 0, width, height };

  while (queue.length > 0) {
    const placed = placeRow(takeRow(queue, Math.min(rect.width, rect.height)), rect);
    boxes.push(...placed.boxes);
    rect = placed.rest;
  }
  return boxes;
}
