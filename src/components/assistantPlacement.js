export const launcherSize = 54;

const launcherSpace = launcherSize + 10;
const defaultSize = { width: 460, height: 560 };
const minSize = { width: 280, height: 240 };
const corners = ["top-left", "top-right", "bottom-left", "bottom-right"];

export function nearestCorner(x, y) {
  return (y < .5 ? "top" : "bottom") + (x < .5 ? "-left" : "-right");
}

export function resolveCorner(saved) {
  if (corners.includes(saved)) return saved;
  // Older installations saved a point as fractions of the launcher's travel.
  if (Number.isFinite(saved?.x) && Number.isFinite(saved?.y)) return nearestCorner(saved.x, saved.y);
  return "bottom-right";
}

function fitDimension(value, fallback, min, max) {
  const wanted = Number.isFinite(value) ? value : fallback;
  return Math.min(max, Math.max(min, wanted));
}

export function assistantPlacement(width, height, corner, preferredSize) {
  const [vertical, horizontal] = resolveCorner(corner).split("-");
  const atTop = vertical === "top";
  const atLeft = horizontal === "left";
  const launcher = {
    left: atLeft ? 0 : Math.max(0, width - launcherSize),
    top: atTop ? 0 : Math.max(0, height - launcherSize),
  };

  // Choose the opening direction from the viewport alone so resizing never flips the panel.
  const openBeside = width > height && height < defaultSize.height + launcherSpace
    && (width >= defaultSize.width + launcherSpace || height < minSize.height + launcherSpace);
  const spaceX = openBeside ? Math.min(launcherSpace, width) : 0;
  const spaceY = openBeside ? 0 : Math.min(launcherSpace, height);
  const maxWidth = width - spaceX;
  const maxHeight = height - spaceY;
  const minWidth = Math.min(minSize.width, maxWidth);
  const minHeight = Math.min(minSize.height, maxHeight);
  const panelWidth = fitDimension(preferredSize?.width, defaultSize.width, minWidth, maxWidth);
  const panelHeight = fitDimension(preferredSize?.height, defaultSize.height, minHeight, maxHeight);
  const panel = {
    left: atLeft ? spaceX : width - panelWidth - spaceX,
    top: atTop ? spaceY : height - panelHeight - spaceY,
    width: panelWidth,
    height: panelHeight,
  };
  const grip = (atTop ? "bottom" : "top") + (atLeft ? "-right" : "-left");
  return { launcher, panel, grip, panelLimits: { minWidth, minHeight, maxWidth, maxHeight } };
}
