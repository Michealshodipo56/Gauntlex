export function menuPosition(rect: { top: number; bottom: number; left: number; right: number; width: number }, viewport: { width: number; height: number }, count: number, align: "left" | "right") {
  const width = Math.min(viewport.width - 24, Math.max(rect.width, 240));
  const below = viewport.height - rect.bottom - 16;
  const above = rect.top - 16;
  const height = Math.min(320, count * 58 + 12);
  const upwards = below < Math.min(height, 180) && above > below;
  const maxHeight = Math.max(80, Math.min(320, upwards ? above : below));
  return {
    width, maxHeight,
    left: Math.max(12, Math.min(viewport.width - width - 12, align === "right" ? rect.right - width : rect.left)),
    top: upwards ? Math.max(12, rect.top - Math.min(height, maxHeight) - 6) : rect.bottom + 6,
  };
}
