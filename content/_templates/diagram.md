# Drawing a blueprint diagram

Diagrams live in `public/diagrams/<project-slug>.svg`, and the project's frontmatter needs
`diagram: { figure: "Fig. N", caption: "..." }`.

- The root is `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 W H">` with no width, height or styles.
- Every stroke is a `<path>`, `<rect>` or `<circle>` with `class="ln"` and `pathLength="1"`.
- `style="--i:N"` sets draw order: N × 120 ms after the sheet scrolls into view.
- Add `note` for amber (`class="ln note"`) and `thick` for a heavier line.
- Labels are `<text>`; `class="note"` makes them amber, `class="sm"` makes them small. Give them the same `--i` as the shape they label.
- Don't set colors or fonts; the sheet styles everything (white pencil on blueprint blue, hand lettering, wobble).
