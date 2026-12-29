import { createSuperellipseCorner } from './superellipse.js';

export interface ContourBox {
  x: number;
  y: number;
  width: number;
  height: number;
  rx: number;
  ry: number;
  exponent: number;
}

type Side = 'top' | 'bottom' | 'left' | 'right';

// Draw every join with the trigger above the sheet. Only the outline and
// its cutout use these axes. The panel, content and hit targets stay upright.
function abovePanel(box: ContourBox, side: Side): ContourBox {
  if (side === 'bottom') return box;
  if (side === 'top') return { ...box, y: -box.y - box.height };
  return {
    x: box.y,
    y: side === 'left' ? -box.x - box.width : box.x,
    width: box.height,
    height: box.width,
    rx: box.ry,
    ry: box.rx,
    exponent: box.exponent,
  };
}

const toScreen = {
  bottom: undefined,
  top: 'scale(1 -1)',
  right: 'matrix(0 1 1 0 0 0)',
  left: 'matrix(0 1 -1 0 0 0)',
};

/** Interpolate from the adjoining edge in the resolved placement, in popup coordinates. */
export function popoverFrame(
  anchor: ContourBox,
  target: ContourBox,
  side: Side,
  progress: number,
  detached: boolean,
) {
  const dx = side === 'left' ? -anchor.width : side === 'right' ? anchor.width : 0;
  const dy = side === 'top' ? -anchor.height : side === 'bottom' ? anchor.height : 0;
  const surface = {
    ...target,
    x: (anchor.x + dx) * (1 - progress) + target.x * progress,
    y: (anchor.y + dy) * (1 - progress) + target.y * progress,
    width: anchor.width + (target.width - anchor.width) * progress,
    height: anchor.height + (target.height - anchor.height) * progress,
  };
  const trigger = abovePanel(anchor, side);
  const panel = abovePanel(surface, side);
  const separation = panel.y - trigger.y - trigger.height;
  const overlap = Math.min(trigger.x + trigger.width, panel.x + panel.width) - Math.max(trigger.x, panel.x);
  // The positioner snaps to device pixels. A requested gap, however small,
  // must still produce two independent perimeters.
  const joined = !detached && Math.abs(separation) <= 0.8 && overlap > 1;
  const x = Math.min(trigger.x, panel.x) - 4;
  const y = Math.min(trigger.y, panel.y) - 4;
  const right = Math.max(trigger.x + trigger.width, panel.x + panel.width) + 4;
  const bottom = Math.max(trigger.y + trigger.height, panel.y + panel.height) + 4;
  const triggerPath = popoverBoxPath(trigger);
  return {
    surface,
    transform: toScreen[side],
    path: joined ? joinedPopoverPath(trigger, panel) : `${triggerPath} ${popoverBoxPath(panel)}`,
    cutout: `M ${x} ${y} H ${right} V ${bottom} H ${x} Z ${triggerPath}`,
  };
}

const fmt = (value: number) => String(Number(value.toFixed(3)));
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function normalized(box: ContourBox): ContourBox {
  return {
    ...box,
    rx: clamp(box.rx, 0, box.width / 2),
    ry: clamp(box.ry, 0, box.height / 2),
    exponent: clamp(box.exponent, 2, 5),
  };
}

// The library's cubic corner is also used by its other superellipse shapes.
// Mirror and reverse it to follow a clockwise outline around each quadrant.
function corner(cx: number, cy: number, box: ContourBox, sx: 1 | -1, sy: 1 | -1, reverse: boolean): string {
  const segments = createSuperellipseCorner(box.rx, box.ry, box.exponent)?.segments();
  if (!segments) return '';
  const xy = (p: { x: number; y: number }) => `${fmt(cx + sx * p.x)} ${fmt(cy + sy * p.y)}`;
  return (reverse ? [...segments].reverse() : segments)
    .map((segment) => {
      const points = reverse ? [segment[2], segment[1], segment[0]] : [segment[1], segment[2], segment[3]];
      return `C ${points.map(xy).join(' ')}`;
    })
    .join(' ');
}

/** A complete rounded body in local coordinates, including its location. */
export function popoverBoxPath(input: ContourBox): string {
  const b = normalized(input);
  const right = b.x + b.width;
  const bottom = b.y + b.height;
  if (!b.rx || !b.ry) return `M ${fmt(b.x)} ${fmt(b.y)} H ${fmt(right)} V ${fmt(bottom)} H ${fmt(b.x)} Z`;
  return [
    `M ${fmt(b.x + b.rx)} ${fmt(b.y)} H ${fmt(right - b.rx)}`,
    corner(right - b.rx, b.y + b.ry, b, 1, 1, false),
    `V ${fmt(bottom - b.ry)}`,
    corner(right - b.rx, bottom - b.ry, b, 1, -1, true),
    `H ${fmt(b.x + b.rx)}`,
    corner(b.x + b.rx, bottom - b.ry, b, -1, -1, false),
    `V ${fmt(b.y + b.ry)}`,
    corner(b.x + b.rx, b.y + b.ry, b, -1, 1, true),
    'Z',
  ].join(' ');
}

/**
 * Join a trigger above a panel. Both share an edge and may be wider than one
 * another. Smooth returns are only used where there is room for them; a
 * short S-curve handles equal or almost equal widths without a folded path.
 */
export function joinedPopoverPath(triggerInput: ContourBox, panelInput: ContourBox): string {
  const t = normalized(triggerInput);
  const b = normalized(panelInput);
  const tr = t.x + t.width;
  const br = b.x + b.width;
  const bottom = b.y + b.height;
  const joint = (t.y + t.height + b.y) / 2;
  const riseT = Math.min(10, Math.max(0, joint - (t.y + t.ry)));
  const riseB = Math.min(10, Math.max(0, bottom - b.ry - joint));
  const commands = [
    `M ${fmt(t.x + t.rx)} ${fmt(t.y)} H ${fmt(tr - t.rx)}`,
    corner(tr - t.rx, t.y + t.ry, t, 1, 1, false),
  ];

  const outerRight = br - tr - b.rx;
  const innerRight = tr - br - t.rx;
  if (outerRight > 0.5 && b.rx && b.ry) {
    const run = Math.min(12, outerRight);
    commands.push(`V ${fmt(joint - riseT)} Q ${fmt(tr)} ${fmt(joint)} ${fmt(tr + run)} ${fmt(joint)}`);
    commands.push(`H ${fmt(br - b.rx)}`, corner(br - b.rx, joint + b.ry, b, 1, 1, false));
  } else if (innerRight > 0.5 && t.rx && t.ry) {
    const run = Math.min(12, innerRight);
    commands.push(`V ${fmt(joint - t.ry)}`, corner(tr - t.rx, joint - t.ry, t, 1, -1, true));
    commands.push(`H ${fmt(br + run)} Q ${fmt(br)} ${fmt(joint)} ${fmt(br)} ${fmt(joint + riseB)}`);
  } else {
    commands.push(
      `V ${fmt(joint - riseT)} C ${fmt(tr)} ${fmt(joint)} ${fmt(br)} ${fmt(joint)} ${fmt(br)} ${fmt(joint + riseB)}`,
    );
  }

  commands.push(
    `V ${fmt(bottom - b.ry)}`,
    corner(br - b.rx, bottom - b.ry, b, 1, -1, true),
    `H ${fmt(b.x + b.rx)}`,
    corner(b.x + b.rx, bottom - b.ry, b, -1, -1, false),
  );

  const outerLeft = t.x - b.x - b.rx;
  const innerLeft = b.x - t.x - t.rx;
  if (outerLeft > 0.5 && b.rx && b.ry) {
    const run = Math.min(12, outerLeft);
    commands.push(`V ${fmt(joint + b.ry)}`, corner(b.x + b.rx, joint + b.ry, b, -1, 1, true));
    commands.push(`H ${fmt(t.x - run)} Q ${fmt(t.x)} ${fmt(joint)} ${fmt(t.x)} ${fmt(joint - riseT)}`);
  } else if (innerLeft > 0.5 && t.rx && t.ry) {
    const run = Math.min(12, innerLeft);
    commands.push(`V ${fmt(joint + riseB)} Q ${fmt(b.x)} ${fmt(joint)} ${fmt(b.x - run)} ${fmt(joint)}`);
    commands.push(`H ${fmt(t.x + t.rx)}`, corner(t.x + t.rx, joint - t.ry, t, -1, -1, false));
  } else {
    commands.push(
      `V ${fmt(joint + riseB)} C ${fmt(b.x)} ${fmt(joint)} ${fmt(t.x)} ${fmt(joint)} ${fmt(t.x)} ${fmt(joint - riseT)}`,
    );
  }
  commands.push(`V ${fmt(t.y + t.ry)}`, corner(t.x + t.rx, t.y + t.ry, t, -1, 1, true), 'Z');
  return commands.join(' ');
}
