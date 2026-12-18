# Galactic Chronicle 4.4 · Starlight

## A first flight

Start **The Ninth Beacon** in an empty slot to see the command table immediately. Tap a numbered route and watch the row of twelve cabin lights. Every lit square is a seat available to civilians. Launch still requires a separate decision. In other military missions, the numbered routes select your opening tactical approach.

You can keep playing an existing life. Use **Find** to jump straight to the new views.

| Search for | Where to find it | What to try |
| --- | --- | --- |
| 3D atlas | Galaxy → Map | Drag to orbit, select a star and center the view. Expand the patrol legend to isolate a hyperlane and select a stop. |
| Portrait studio | Life → Overview | Move the age slider, preview uniforms and return to Today. Buying an outfit spends the displayed credits. |
| Family tree | Life → People | Inspect a portrait to see its record. Select a relative to jump to their relationship controls. |
| Ship interior | Assets → Gear | Tour six rooms with the arrows. Inspect the glowing points. In the captain’s quarters, set the lighting or display an earned relic. |

In the atlas, try **Naboo → Landmark**. Use the expand button on a vista to browse the three illustrations. The world descriptions and destinations come from the planet and regional life catalogs. Worlds with similar landscapes share some artwork.

## How the graphics work

- The atlas uses the existing map coordinates with a deterministic depth for perspective. The five patrols illustrate traffic on named routes. Siege markers use your save. Select **Territory & trade** to see faction borders, filters, convoys and operations.
- With the chart focused, use the arrow keys to rotate, plus and minus to zoom, and Home to reset. The world list works without dragging. Reduced motion stops the automatic flyby, route animation and patrol movement.
- The studio previews your current character at different ages. The slider does not advance time or predict future injuries. Archived ancestors without portrait data have a silhouette.
- Shipyard previews are free. Cabin settings and trophy choices are part of the character save once you own a ship. Existing ships start with amber lighting.
- The 15 eras combine their existing panorama and unit catalog with new palettes, uniform trim and tactical silhouettes. Event illustrations use the story’s setting when available, with the original scene or animation as fallback.

## Verification

Run `npm run lint`, `node --import tsx --test --test-concurrency=4 src/engine/*.test.ts` and `npm run build`. The production offline manifest should include the opening panorama and all twelve room and world images.
