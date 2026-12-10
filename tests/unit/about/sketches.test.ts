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

test("matching uses whole words, so unrelated interests get the generic sketch", () => {
  expect(sketchFor("Playing basketball")).toBe("generic"); // not the pickleball paddle
  expect(sketchFor("Football")).toBe("generic");
  expect(sketchFor("Thread art")).toBe("generic"); // not "read"
  expect(sketchFor("Kayaking")).toBe("generic"); // not "bak"
  expect(sketchFor("Codfish fishing")).toBe("generic"); // not "cod"
  expect(sketchFor("Table tennis")).toBe("pickleball");
  expect(sketchFor("Baking bread")).toBe("cooking");
  expect(sketchFor("Coding side projects")).toBe("projects");
  expect(sketchFor("Reading webtoons")).toBe("manga");
});
