export interface RectLike {
  left: number;
  top: number;
  width: number;
  height: number;
  right: number;
  bottom: number;
}

export interface SizeLike {
  width: number;
  height: number;
}

export interface TooltipLayout {
  left: number;
  top: number;
  placement: 'top' | 'bottom';
  arrowLeft: number;
}

/**
 * Computes viewport-safe fixed coordinates for a floating tooltip anchored to a trigger element.
 * Defaults to placing the tooltip above the trigger (ideal for a bottom-docked ControlDock),
 * falls back to whichever vertical side has sufficient or greater room, and clamps both axes.
 */
export function computeTooltipPosition(
  trigger: RectLike,
  tooltip: SizeLike,
  viewport: SizeLike,
  gap = 10,
  margin = 12,
): TooltipLayout {
  const safeViewportW = Math.max(1, viewport.width);
  const safeViewportH = Math.max(1, viewport.height);
  const safeTooltipW = Math.max(1, tooltip.width || 0);
  const safeTooltipH = Math.max(1, tooltip.height || 0);
  const safeTriggerW = Math.max(0, trigger.width || 0);

  const triggerCenterX = trigger.left + safeTriggerW / 2;

  const maxLeft = Math.max(margin, safeViewportW - safeTooltipW - margin);
  const idealLeft = triggerCenterX - safeTooltipW / 2;
  const left = Math.min(maxLeft, Math.max(margin, idealLeft));

  const spaceAbove = trigger.top - margin;
  const spaceBelow = safeViewportH - trigger.bottom - margin;
  const needed = safeTooltipH + gap;

  let placement: 'top' | 'bottom' = 'top';
  if (spaceAbove >= needed) {
    placement = 'top';
  } else if (spaceBelow >= needed) {
    placement = 'bottom';
  } else {
    placement = spaceBelow > spaceAbove ? 'bottom' : 'top';
  }

  const rawTop =
    placement === 'top'
      ? trigger.top - safeTooltipH - gap
      : trigger.bottom + gap;
  const maxTop = Math.max(margin, safeViewportH - safeTooltipH - margin);
  const top = Math.min(maxTop, Math.max(margin, rawTop));

  const arrowPadding = Math.min(14, Math.floor(safeTooltipW / 2));
  const rawArrowLeft = triggerCenterX - left;
  const arrowLeft = Math.min(
    Math.max(arrowPadding, safeTooltipW - arrowPadding),
    Math.max(arrowPadding, rawArrowLeft),
  );

  return {
    left: Math.round(left),
    top: Math.round(top),
    placement,
    arrowLeft: Math.round(arrowLeft),
  };
}
