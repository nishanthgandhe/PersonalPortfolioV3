import { expect, test } from "vitest";
import { sketchFor } from "@/components/about/sketches";

test("each interest gets the matching sketch, and anything new gets the generic one", () => {
  expect(sketchFor("Reading manga and manhwa")).toBe("manga");
  expect(sketchFor("Cooking")).toBe("cooking");
  expect(sketchFor("Playing pickleball")).toBe("pickleball");
  expect(sketchFor("Building random projects")).toBe("projects");
  expect(sketchFor("Listening to music")).toBe("music");
  expect(sketchFor("Gardening")).toBe("generic");
});
