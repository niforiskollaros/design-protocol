# Opt-in comparison sheet

Use `/dp-eng_review --rendered <url-a> --compare <url-b>` to put two variants that already run side by side for a person to choose between. Never create, restyle or simulate a variant to fill a side.

## Capture both variants

Follow [rendered review](rendered-review.md) once for each URL, with its limits unchanged. Use one user goal, one named state, the same sample content and the same screenshot method for both. At 390 × 844 and 1280 × 800, save a PNG of the visible viewport (not the full page) for each variant, taken on a fresh load before any tabbing or scrolling, so both sides show the same focus and scroll position. Run the review's interactions afterwards and describe what they showed in the evidence text. Open every screenshot before describing it.

Compare only what matches. If either variant shows a different state or different sample content, or lacks a capture at either size, or the same regions cannot be found in both, write no sheet. Say what differs or is missing, report each rendered review separately, and do not rank or prefer a variant.

## Build the sheet

Write `manifest.json` in a new folder the user names, or else a new temporary folder, with the screenshots beside it. Fill `state` and `sampleContent` per variant from what that screen showed, not from what was requested; when both match, write them identically.

```json
{
  "goal": "the user's stated goal",
  "variants": [
    {
      "label": "A: short name",
      "url": "http://127.0.0.1:3000/a",
      "state": "the state observed",
      "sampleContent": "the content observed",
      "pixelRatio": 1,
      "captures": { "390x844": "a-390.png", "1280x800": "a-1280.png" }
    },
    { "label": "B: short name", "...": "the same fields" }
  ],
  "regions": [
    {
      "name": "Primary action",
      "where": "how to find it on both screens",
      "variants": [
        { "gain": "...", "downside": "...", "evidence": "viewport, then the screenshot or browser reading" },
        { "gain": "...", "downside": "...", "evidence": "..." }
      ]
    }
  ],
  "limitations": ["every observed condition that may change how a screen looks, such as a failed asset or an outside request, with the variant and viewport"],
  "notChecked": ["every check either rendered review left not checked, with the variant and viewport"]
}
```

Set `pixelRatio` to the screenshot's pixels per CSS pixel: the browser's `window.devicePixelRatio`, or 1 when the screenshot is saved at CSS-pixel size. Keep what was observed in `limitations` apart from what was never checked in `notChecked`.

Name each region after its job on the screen, not its position or a variant's styling, and reuse a name the project's design notes already give it. Write a gain and a downside for both variants, each resting on the evidence beside it; write "None observed" rather than inventing one. Do not score, rank or recommend, in the sheet or the reply.

Run `node <this skill's folder>/scripts/comparison-sheet.js manifest.json comparison.html`. It embeds the screenshots in one HTML file with no scripts and no outside references, and writes nothing when the evidence does not match. Report its reasons instead of editing the manifest to get past them. If Node or the script is unavailable, say that no sheet was built.

Open the sheet in the browser and check that all four screenshots display. If any does not, or the sheet cannot be opened, do not hand it over; say why. Otherwise give the user the sheet's absolute path, say that the screenshots inside it show the sample content, and ask which variant they choose for which region, and why. The choice is theirs; it is not a sign-off and completes no phase.

## Record a choice

Record nothing unless the user asks. When they do, take the variant, region and reason from their words, ask for any that is missing, and add it to the decision notes the project already has. Check whether `.design/config.json` exists only to find those notes; load nothing else from the workflow and run no phase step.

- With `.design/config.json` (workflow mode): one row in the **Key Decisions** table of `.design/PROJECT.md`: date, `Review`, `<region>: <variant>`, their reason, `User`.
- Otherwise: the decision note the user names or the project already keeps, in its own format, with the region named.

If there are no decision notes, give the user the line to keep and create no file. Change nothing else: no state, config, implementation or verification result.
