import type { FramingViewport } from './camera-math';

const viewerPanels = '.atlas-ribbon,.layers-panel,.exploration-panel,.reference-panel,.view-controls,.viewport-identification,.top-actions,.bottom-dock,.atlas-tool-dock,.atlas-workbar';

export function framingPanels(canvas: HTMLCanvasElement, inspector: boolean): Element[] {
  const comparison = canvas.closest('.atlas-comparison');
  if (comparison) return [...comparison.querySelectorAll('.comparison-controls')];
  const viewer = canvas.closest('.atlas-viewer');
  const panels = [...(viewer?.querySelectorAll(viewerPanels) ?? [])];
  if (inspector) {
    const detail = canvas.ownerDocument.querySelector('.detail-sheet');
    if (detail) panels.push(detail);
  }
  return panels;
}

export function clearFramingViewport(canvas: HTMLCanvasElement, panels: Element[]): FramingViewport {
  const canvasRect = canvas.getBoundingClientRect();
  const { width, height } = canvasRect;
  const full = { width, height };
  if (Math.min(width, height) < 80) return full;
  const inset = 10;
  const bounds = { left: inset, top: inset, right: width - inset, bottom: height - inset };
  const blockers = panels.flatMap(panel => {
    const rect = panel.getBoundingClientRect();
    if (!rect.width || !rect.height || getComputedStyle(panel).visibility === 'hidden') return [];
    const box = {
      left: Math.max(bounds.left, rect.left - canvasRect.left - 6),
      right: Math.min(bounds.right, rect.right - canvasRect.left + 6),
      top: Math.max(bounds.top, rect.top - canvasRect.top - 6),
      bottom: Math.min(bounds.bottom, rect.bottom - canvasRect.top + 6),
    };
    return box.right > box.left && box.bottom > box.top ? [box] : [];
  });
  const edges = [...new Set([bounds.left, bounds.right, ...blockers.flatMap(box => [box.left, box.right])])].sort((a, b) => a - b);
  let best = bounds;
  let bestArea = 0;
  let bestCenterDistance = Infinity;
  // For each horizontal span, the union of intersecting panels leaves vertical gaps.
  for (const [i, left] of edges.entries()) {
    for (const right of edges.slice(i + 1)) {
      if (right - left < 40) continue;
      const overlaps = blockers.filter(box => box.left < right && box.right > left).sort((a, b) => a.top - b.top);
      let top = bounds.top;
      for (const box of [...overlaps, { top: bounds.bottom, bottom: bounds.bottom }]) {
        const bottom = box.top;
        const area = (right - left) * (bottom - top);
        const centerDistance = Math.hypot((left + right - width) / 2, (top + bottom - height) / 2);
        if (bottom - top >= 40 && (area > bestArea || (area === bestArea && centerDistance < bestCenterDistance))) {
          best = { left, right, top, bottom };
          bestArea = area;
          bestCenterDistance = centerDistance;
        }
        top = Math.max(top, box.bottom);
      }
    }
  }
  return { ...full, ...best };
}
