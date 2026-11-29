# Visual identity

The visual identity of Lux (the company) and MicroMatic (the software) is
developed here: palette, type, the form of the UI, the colours with a function
in the app, the logos and their shader animation. This folder is its source of
truth. The diploma workspace (`diplomarbeit_hf_gibb`,
`04_Entwicklung/Konzept/marketing/branding/`) only documents it and keeps
images baked from it.

## Edit

```sh
deno task visual_identity      # http://127.0.0.1:8765/visual_identity/
```

The page shows the editor on the left and one sheet per tab on the right:
colour, type and UI; the logos with their animations; the loading screen of the
app. **Save** (Ctrl+S) writes `visual_identity.json`. The app reads it at its
next start (reload the page). The server listens on 127.0.0.1 only and writes
nothing but `visual_identity.json` and the logos (`visual_identity_denojs.js`).
The page also opens from the app server (`/visual_identity/index.html`), but
there it cannot save.

## Files

| file | what |
| --- | --- |
| `visual_identity.json` | the visual identity, the one place its values are written |
| `visual_identity.module.js` | turns it into the CSS variables `--vi-*`; the app and the page both use it |
| `logo_shader.module.js` | the shader animation of a logo, from the lines of its SVG |
| `logo_import.module.js` | a DXF or SVG file becomes a logo: viewBox 24 × 24, stroke 1.5, fitted into 20 |
| `logo/lux.svg`, `logo/micromatic.svg` | the logos; replaced on the page, the version before goes to `logo/archive/` |
| `index.html` | the page |
| `../loading_screen.module.js`, `../loading_screen.css` | the loading screen of the app, also shown on the page |

## How the app uses it

`index.html` of the app loads `loading_screen.module.js` first. It reads
`visual_identity.json`, sets the `--vi-*` variables on the page and loads the
fonts from Google Fonts, then shows the logo of MicroMatic drawing itself.
`index.js` mounts the app once the variables are set and ends the screen
(at the earliest when the logo has drawn itself; a click ends it at once).

`index.css` gives the variables the names it uses at the top (`--bg`,
`--surface`, `--text`, `--dim`, `--accent-0` …) and has no colours of its own,
apart from black and white on the camera image and the red measuring line of
the Size tool. The font sizes of the app are its own, they do not follow the
type scale. `tests/visual_identity_test.js` checks both.

| in the visual identity | in the app |
| --- | --- |
| roles background, surface, text, muted, border | `--bg`, `--surface-solid` (and `--surface`, 85 %), `--text`, `--dim`, `--border` |
| X axis · Y axis, active · Z axis, focus | `--accent-0` · `--accent-1` · `--accent-2` |
| warning · danger | `--yellow` · `--danger` |
| corner radius | `--radius`, every corner up to 10 px |
| body font · numbers and code | `--font-body` · `--font-mono` |

The roles primary and text on primary, the headings, border width and padding
are used by the sheets of the page so far, not yet by the app.

The icon of the entry `MicroMatic` in the application menu and on the desktop
is the logo of MicroMatic in the role primary on a rounded square in the role
background. `deno task install` makes it (`launcher/icon_micromatic.svg`, not
in git) and makes it again after a change here; `deno task doctor` tells when
it is behind.

## The format of visual_identity.json

- `a_o_color`: the palette, `{ s_name, s_hex }`. The roles point to a colour by its name.
- `o_font`: `o_heading`, `o_body`, `o_mono` with `s_family` (any family of Google Fonts) and `n_weight`; `n_scale` is the factor from one font size to the next.
- `o_ui.o_role.<role>`: `{ s_name__color, n_tint }`, the share in percent of the palette colour, the rest white.
- `o_ui.o_s_hex__function`: `axis_x`, `axis_y`, `axis_z`, `warning`, `danger` as HEX.
- `o_shader`: `s_name__animation__loading` (`draw`, `focus` or `isoline`), and the isolines: `n_width__isoline` and `n_gap__isoline` in stroke widths, `n_shade__isoline` 0 to 1.

## Logos

Jonas draws the logos in Onshape and exports them as DXF (Onshape writes only
LINE and ARC). **DXF or SVG …** on the page turns the file into a logo and
replaces it at once, apart from Save. The shader reads the lines of the SVG as
straight segments and measures, per pixel, the shortest distance to them; no
SDF formula of the shape. A stroke grows from its first point in `draw`; an arc
from a DXF is written as two strokes from its middle, so it grows to both sides.
