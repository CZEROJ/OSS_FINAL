import test from "node:test";
import assert from "node:assert/strict";
import { assistantPlacement, launcherSize, nearestCorner, resolveCorner } from "../src/components/assistantPlacement.js";

test("saved positions snap to the nearest corner, including previous free positions", () => {
  assert.equal(nearestCorner(.12, .45), "top-left");
  assert.equal(nearestCorner(.97, .1), "top-right");
  assert.equal(resolveCorner({ x: .3, y: .9 }), "bottom-left");
  assert.equal(resolveCorner({ x: .51, y: .9 }), "bottom-right");
  assert.equal(resolveCorner("top-right"), "top-right");
  assert.equal(resolveCorner({ x: 0 }), "bottom-right");
  assert.equal(resolveCorner(null), "bottom-right");
});

test("all corners keep the launcher and resized chat inside the main area with a gap", () => {
  for (const [width, height] of [[1040, 720], [320, 640], [700, 260], [284, 200]]) {
    for (const vertical of ["top", "bottom"]) {
      for (const horizontal of ["left", "right"]) {
        const corner = vertical + "-" + horizontal;
        const dock = assistantPlacement(width, height, corner);
        for (const size of [{ width: 1300, height: 1000 }, { width: 45, height: 60 }]) {
          const { panel, launcher, grip, panelLimits } = assistantPlacement(width, height, corner, size);
          assert.equal(launcher.top, vertical === "top" ? 0 : height - launcherSize);
          assert.equal(launcher.left, horizontal === "left" ? 0 : width - launcherSize);
          assert.ok(panel.left >= 0 && panel.left + panel.width <= width);
          assert.ok(panel.top >= 0 && panel.top + panel.height <= height);
          assert.ok(panel.left >= launcher.left + launcherSize + 10 || panel.left + panel.width + 10 <= launcher.left
            || panel.top >= launcher.top + launcherSize + 10 || panel.top + panel.height + 10 <= launcher.top);
          assert.ok(panel.width >= panelLimits.minWidth && panel.height >= panelLimits.minHeight);
          assert.equal(grip, (vertical === "top" ? "bottom" : "top") + (horizontal === "left" ? "-right" : "-left"));
          const fixedX = horizontal === "left" ? panel.left : panel.left + panel.width;
          const fixedY = vertical === "top" ? panel.top : panel.top + panel.height;
          assert.equal(fixedX, horizontal === "left" ? dock.panel.left : dock.panel.left + dock.panel.width);
          assert.equal(fixedY, vertical === "top" ? dock.panel.top : dock.panel.top + dock.panel.height);
        }
      }
    }
  }
});

test("a user can enlarge the chat beyond its default size and fit it onto a phone", () => {
  const preferred = { width: 680, height: 630 };
  const desktop = assistantPlacement(1024, 720, "bottom-right", preferred).panel;
  assert.equal(desktop.width, 680);
  assert.equal(desktop.height, 630);
  const phone = assistantPlacement(350, 500, "bottom-right", preferred).panel;
  assert.equal(phone.width, 350);
  assert.ok(phone.height < 500);
});
