# CODE STORM Branding in BriefReady 2.0

The project uses the team-supplied wordmark and visual emblem without replacing the BriefReady product name.

## Asset locations

- `client/public/brand/code-storm-wordmark.png` — CODE STORM wordmark used for team attribution in the application footer and About panel.
- `client/public/brand/code-storm-emblem.png` — visual emblem used in the sidebar and as the browser favicon.
- `client/public/brand/code-storm-brand-lockup.jpg` — compact combined wordmark + emblem used in generated PDF and DOCX project briefs.
- `client/src/assets/brandExportAssets.js` — embedded JPEG data URI for reliable client-side PDF/DOCX export in both the browser and Node test environment.

## UI components

`client/src/components/branding/BrandAssets.jsx` exports `TeamWordmark` and `TeamEmblem`. Use these shared components rather than duplicating raw image paths in additional screens.

## Export branding

`client/src/utils/documentExporter.js` embeds the CODE STORM lockup at the top of generated PDF and DOCX briefs. The actual PDF/DOCX generator remains client-side; these assets do not require backend endpoints.

## Updating the artwork

If the artwork changes, replace the two PNGs and the combined lockup, then regenerate the JPEG data URI in `brandExportAssets.js`. Keep the image aspect ratios intact and run both client test suites and the PDF/DOCX render checks after the update.
