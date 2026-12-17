import { describe, expect, it } from "vitest";
import { groupOf } from "./groups.js";

describe("groupOf — 속성군", () => {
  it.each([
    ["color", "color"],
    ["background-color", "color"],
    ["border-top-color", "color"],
    ["padding-inline", "spacing"],
    ["margin-top", "spacing"],
    ["gap", "spacing"],
    ["max-width", "layout_size"],
    ["height", "layout_size"],
    ["font-size", "typography"],
    ["letter-spacing", "typography"],
    ["border-radius", "decoration"],
    ["box-shadow", "decoration"],
    ["display", "other"],
  ])("%s → %s", (p, g) => expect(groupOf(p)).toBe(g));
});
