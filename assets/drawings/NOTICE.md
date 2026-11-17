# Third-party line drawings

`library.json` contains stroke data converted from these open-source icon sets:

| Set | Version | License | Source |
|---|---|---|---|
| Tabler Icons (outline) | 3.50.0 (npm `@tabler/icons`) | MIT, see `licenses/TABLER_ICONS_LICENSE.txt` | https://github.com/tabler/tabler-icons |
| Lucide | 1.71.0 (npm `lucide-static`) | ISC, see `licenses/LUCIDE_LICENSE.txt` | https://github.com/lucide-icons/lucide |

How the SVGs were changed:
- flattened to polylines and normalised to a [-1, 1] box;
- resampled to even spacing;
- filtered and curated for the show.

Icons with letters, digits, brand logos or religious symbols were removed, as were UI-only icons such as arrows, file and device glyphs.
