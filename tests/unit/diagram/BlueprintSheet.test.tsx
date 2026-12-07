import { render, screen } from "@testing-library/react";
import { beforeEach, expect, test, vi } from "vitest";
import BlueprintSheet from "@/components/diagram/BlueprintSheet";

const SVG = '<svg viewBox="0 0 10 10"><path class="ln" pathLength="1" d="M0 0L5 5"/></svg>';

beforeEach(() => {
  // jsdom has neither; the component must not be drawn until it scrolls into view.
  vi.stubGlobal("IntersectionObserver", class { observe() {} disconnect() {} });
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {} }));
});

test("renders title block and injected strokes", () => {
  render(<BlueprintSheet svg={SVG} title="Heimdall" figure="Fig. 1" date="Fall 2026" caption="what happens to one tool call" />);
  expect(screen.getByText("Heimdall")).toBeInTheDocument();
  expect(screen.getByText("Fig. 1")).toBeInTheDocument();
  expect(screen.getByText("what happens to one tool call")).toBeInTheDocument();
  expect(document.querySelector("path.ln")).not.toBeNull();
});

test("waits to draw until visible", () => {
  const { container } = render(<BlueprintSheet svg={SVG} title="t" figure="f" date="d" caption="c" />);
  expect(container.firstElementChild).toHaveAttribute("data-drawn", "false");
});

test("animate=false is drawn immediately", () => {
  const { container } = render(<BlueprintSheet animate={false} svg="<svg/>" title="t" figure="f" date="d" caption="c" />);
  expect(container.firstElementChild).toHaveAttribute("data-drawn", "true");
});

test("reduced motion is drawn immediately", () => {
  vi.stubGlobal("matchMedia", (q: string) => ({ matches: q.includes("reduce"), media: q, addEventListener() {}, removeEventListener() {} }));
  const { container } = render(<BlueprintSheet svg={SVG} title="t" figure="f" date="d" caption="c" />);
  expect(container.firstElementChild).toHaveAttribute("data-drawn", "true");
});
