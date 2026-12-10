# Diagram art style guide — mechanical engineering textbooks

> **Repo note.** This guide was written from the owner's licensed textbooks. The referenced
> `style-samples/*.png` page images are copyrighted textbook pages, so they are **not** in this
> repository. Work from the written rules below. They are complete enough to reproduce the look.
> In code, the tokens in §15 are the single source of truth (`src/diagrams/theme.ts`).


Use this when asking a diagram-making agent (or when drawing in matplotlib / SVG) to match the owner's textbooks. The **dominant style** is the modern US/Wiley–Pearson–CRC engineering-mechanics look, led by **Meriam, Kraige & Bolton, *Statics* and *Dynamics*, 9th edition**, with close cousins in **Hibbeler *Statics* 12e** and **Mott *Applied Strength of Materials* 7e**. Çengel uses a warmer, more pictorial style for thermo and fluids. Older UK texts (Hearn, Hannah & Stephens, Hannah & Hillier, Bird in places) are thinner, monochrome, and more "inked textbook".

**Reproduce the Meriam-led dominant style** for daily theory lessons unless the lesson is explicitly following a Çengel process diagram, a Hearn/Hannah monochrome beam sketch, or a Bird scale vector diagram.

Open these five PNGs first — they are the best visual brief:

1. `style-samples/Meriam_Statics_9e_p075.png` — sample free-body diagrams
2. `style-samples/Meriam_Statics_9e_p036.png` — force vectors, components, dashed axes, dimension ticks
3. `style-samples/Meriam_Statics_9e_p071.png` — support and contact-force conventions
4. `style-samples/Meriam_Statics_9e_p147.png` — beam, distributed load, shear and moment plots
5. `style-samples/Mott_Applied_Strength_p083.png` — cable FBD, components, closed vector triangle

Hibbeler extras that are also worth matching for mechanics: `Hibbeler_Statics_12e_p032.png` (component triangles) and `Hibbeler_Statics_12e_p090.png` (particle FBD). Thermo: `Cengel_Thermodynamics_9e_p096.png`. SFD/BMD alternative: `Darbyshire_Mechanical_Engineering_p058.png`.

All samples: `style-samples/`. Book index: `(book index kept outside the repo)`.

---

## 1. Overall look

- White (or very near-white) background. No drop shadows, no 3D perspective grids, no glossy lighting on the line work.
- The diagram is a **clean 2D line drawing** sitting in the margin or in a figure block, with plenty of white space around it. It is not a screenshot, not an isometric CAD view, and not a handwritten sketch.
- Physical bodies are simple idealisations: a slender rectangle for a beam, a small filled circle or a short heavy line for a particle or a pin, a light filled block for a "body", a thin line for a cable or rod.
- One figure does one job. A worked example often has a **setup drawing** (sometimes lightly pictorial) and a **free-body diagram** side by side or one above the other, with the same orientation and the same labels.
- Colour is used sparingly and with a consistent meaning (see below). The default ink is dark grey/black.

---

## 2. Colour palette (dominant Meriam style)

Approximate hex values, sampled from the 9e Statics/Dynamics pages:

| Role | Colour | Approx. hex | Notes |
|---|---|---|---|
| Body fill (beams, blocks, plates) | Pale steel blue / grey-blue | `#C5D4E0` to `#D7E2EA` | Flat fill, no gradient. Optional thin darker outline. |
| Body outline | Mid grey to black | `#333333` / `#1A1A1A` | Medium line. |
| Force and moment arrows (applied loads, reactions, resultants) | Mid–strong red | `#E31C23` to `#C41212` | The most distinctive Meriam cue. Almost every vector is red. |
| Distributed-load arrows / load shading | Same red, often at reduced opacity or as a light pink fill under a red curve | `#E31C23` and `#F7C5C7` / `#F4B4B8` | Used on beams and on V, M plots. |
| Axes, extension lines, hidden geometric construction | Black or dark grey, **dashed** | `#222222` | See dashes below. |
| Dimension lines and witness ticks | Black | `#222222` | Thin. |
| Water / fluid in a pictorial cut | Medium blue fill | `#4A90C3` to `#3D7EA6` | See the towing-tank boat on Meriam Dynamics PDF p.82. |
| Ground / wall hatch | Mid brown-grey or a slightly darker blue-grey than the body | `#8A8A82` to `#A9B3B8` | Tight 45° hatch, clipped to a small support block. |
| Figure tag (Meriam) | Teal / blue-green filled rectangle, white caps | `#1F8A8A` to `#1A7A7A` | e.g. `FIGURE 3/2` in a small rounded-ish rectangular pill, often bottom-left or under the figure. |
| "Sample problem" heading / hints | Brick red heading; hint callouts in teal | heading `#C41212`, hints `#1F6F8A` | Not part of the diagram itself. |
| Text and variable labels | Black | `#111111` | See typography. |

**Hibbeler variation:** force arrows on free-body diagrams are usually **black**, not red. Component parallelograms or right triangles are filled with a **light blue-grey** (`#A9C4D9` to `#BFD0DE`). Chapter number pills and example banners use bright cyan/blue (`#00A3E0` / `#0094C8`) and teal-green procedure boxes. The line work is otherwise the same family.

**Mott variation:** force arrows are **medium blue** (`#2F6FBF` to `#2C5EA8`), not red. Bodies are black outlines with little or no fill. Angle arcs and component arrows are the same blue. Headings are blue. This is a good alternative if a lesson is taken from Mott, but for mixed lessons prefer Meriam red arrows.

**Çengel variation (thermo / fluids):** much more pictorial and colourful. System boundaries are peach / light terracotta 3D boxes (`#E8B896` to `#F0C7A8`) with a darker rim. Energy change labels sit in a mauve panel (`#C9A0C0`). Heat and work arrows are bright blue or red with a quantity (`W_in = 5 kJ`). Figure captions are bold blue. Use this only for process / control-volume / first-law schematics, not for statics FBDs.

**Monochrome older UK style (Hearn, Hannah & Stephens, much of Bird):** black ink only, no body fill or a very light grey, thinner lines, smaller figures centred in the column. Acceptable for a "classic" beam sketch, but not the default.

---

## 3. Line weights

Think in three weights, as if drawn in technical pen:

| Weight | Suggested | Use |
|---|---|---|
| Hairline / thin | 0.6–0.9 pt (about 0.8 px at 110 dpi, or `lw=0.8–1.1` in matplotlib at a typical 6–8 inch figure) | Dimension lines, witness lines, leader lines, hatch, axis ticks, angle arcs, dashed components |
| Medium | 1.2–1.6 pt | Body outlines, cables, rods, pin circles, beam rectangles, coordinate axes |
| Heavy | 2.0–2.8 pt | **Force and moment vector arrows** (the shaft of the arrow is clearly thicker than the body). A resultant can be a shade heavier than a component. |

Do not use hairline bodies or chunky cartoon outlines. Lines are crisp and constant-width (butt or projecting caps, not rounded brush strokes). Joints meet cleanly.

---

## 4. Arrowheads and vectors

- Arrowheads are **filled, slender, isosceles triangles**, not open v-shaped CAD heads and not "stealth" or "fancy" matplotlib defaults. In matplotlib prefer `FancyArrowPatch` or `annotate` with `arrowstyle='-|>'` or a custom triangular head, then set `mutation_scale` so the head is clearly visible but not huge — about 2.5–3.5 times the shaft width, length roughly 2.2 times its width.
- The head is the same colour as the shaft (red in Meriam, black in Hibbeler FBDs, blue in Mott).
- A **force vector** starts at the point of application (or, for a reaction, at the support) and points in the sense of the force. It does **not** usually have a tail marker other than the start of the shaft.
- A **couple / moment** is a curved circular arrow with a filled triangular head, plus the label `M` or `M_0` beside the arc. In Meriam the moment arrow is the same red as the forces. The arc is a circular segment, not a spiral, and sits just off the section or the body.
- A **resultant** may be drawn with a slightly longer shaft and, in Meriam Fig. 2/7, as a **red dashed** arrow along the line of action, while the two adding forces are solid red. Dashed resultants are acceptable when you are showing composition; solid is fine when the resultant is the only vector of interest.
- Vector length should be **roughly proportional** to magnitude when several forces appear on one diagram, but readability comes first (never let a small force shrink to an invisible stub).
- Do not put mid-shaft arrowheads. Do not use double-ended arrows for a force (those are reserved for dimensions).

---

## 5. Components, dashes and construction

- Rectangular components of a force are drawn as a right triangle or a parallelogram on the vector.
  - Meriam: the two adding forces are solid red; the resultant can be red dashed; component magnitudes are also marked with thin black **dimension ticks** along the axis directions (`F_{1x}`, `F_{2x}`, `R_x`, etc.).
  - Hibbeler: the component triangle / parallelogram is **light-blue filled**, with black outlines and black arrows for `F`, `F_x`, `F_y`. This is the classic "shaded slope triangle".
  - Mott: the FBD shows the original member in outline and the resolved components as blue arrows at the joint; a separate scaled vector triangle is drawn beside it, again in blue, with angles marked.
- **Dashed lines** (`5–6 pt dash, 3–4 pt gap`, or matplotlib `(0, (4, 2.5))`) are used for:
  - coordinate axes beyond the origin (`x` and `y`, often with a short solid L-shaped corner and dashed extensions — Meriam draws a small solid upright `y` and a dashed horizontal `x`, labelled at the tips),
  - hidden geometry (a line of action, a continuation of a cable, a surface normal extended),
  - some resultants or "line of action" indicators,
  - vertical section cut lines through a beam or a load diagram (Darbyshire uses a light blue dashed section line; Meriam uses thin black).
- **Do not dash the body** of the isolated free-body itself. The isolated body is solid. Supports that have been removed are simply gone; their reactions appear as arrows.

---

## 6. Supports, ground and hatching

Match Meriam Fig. 3/1 and 3/2 (`Meriam_Statics_9e_p071.png` and `p075.png`):

- **Pin / hinge:** a small filled or heavily outlined circle at the joint. The FBD of the pin or of the body at that pin shows `A_x` and `A_y` (or `A_h`, `A_v`) as two orthogonal arrows. Do not leave the pin attached to a hatched wall on the FBD — isolate it.
- **Roller / rocker:** a small circle (or a pair of circles) under a flat; on the FBD a single arrow **normal** to the surface, labelled `N` or `B_y`.
- **Fixed / built-in wall (cantilever):** a vertical or horizontal edge with **tight 45° hatching** in a narrow band (about 8–12 hatch lines, evenly spaced). On the FBD the wall disappears and is replaced by the reactions `V` (or `F`) and the couple `M` (curved arrow) at the cut.
- **Smooth surface:** a short thick or double curve for the surface, contact force drawn **normal** to the tangent, labelled `N`. A light dashed tangent can be shown.
- **Rough surface:** the same surface, plus `N` normal and `F` tangent, often with the resultant `R` of those two shown as a dashed (or slightly lighter) arrow from the contact point. Meriam also draws a small red dashed square of components at the contact.
- **Cable / rope / chain:** a thin line, slightly sagging only if weight is not neglected. The force on the body is a tension arrow **away from the body**, along the cable, labelled `T` or `T_A`.
- **Collar or slider on a smooth guide:** a short block on a thin shaft; reaction is normal to the guide only.
- Ground hatch is **clipped** to a small rectangle or a wedge against the support — it never floods the whole figure. Hatch angle is a consistent 45°. In matplotlib use `hatch='///'` on a thin `Rectangle` or a `Polygon`, with `edgecolor` mid-grey and `facecolor` very light or none.

---

## 7. Typography and labels

- **Variables are italic**, almost always with TeX/mathtext: `F`, `T`, `N`, `W`, `V`, `M`, `R`, `P`, `w`, `\theta`, `\mu_k`.
- **Vectors that are named as vectors** may be bold italic (`\mathbf{F}`, `\mathbf{R}`, `\mathbf{F}_1`). Hibbeler is strict about this: bold italic for the vector, light italic for the positive magnitude. Meriam is slightly more relaxed on the FBD itself (`T`, `A_y`) but uses bold italic in the equations (`\mathbf{F}_1`).
- **Subscripts** are italic when they are variables or coordinate letters (`F_x`, `A_y`, `M_0`, `T_B`, `w_0`, `\mu_k`) and upright/roman when they are words or abbreviations (`W_{\mathrm{in}}`, `F_{\mathrm{av}}`) — though many textbook figures simply italicise short subscripts. Prefer italic single-letter subscripts.
- Units and numbers are **upright roman**: `200 N`, `5 kN`, `2 m`, `25^\circ`, `mg`.
- Labels sit **near the arrowhead or just beside the mid-shaft**, never on top of the body if it can be avoided. A subscripted reaction is placed next to its arrow (`A_x`, `A_y`, `B_y`).
- Point names (`A`, `B`, `C`, `O`) are upright or italic capitals, close to the pin or the corner, often with a small filled or open circle at the point.
- Angles are a **thin circular arc** between the two lines, with the symbol `\theta` or a value `25^\circ` sitting in the opening of the arc (or just outside it). A second, slightly larger arc can show a complementary angle. Use a small filled arrowhead on the arc only when the sense of rotation matters; many angle marks have no head.
- Coordinate axes are labelled `x` and `y` (and `z` when needed) in italic at the tip of the axis, sometimes with unit vectors `\mathbf{i}`, `\mathbf{j}` along the axes (Meriam Fig. 2/7). Origin marked `O` if it is used in the algebra.
- Figure captions live **outside** the drawing: Meriam uses a teal pill `FIGURE 3/2`; Hibbeler uses italic `Fig. 2–15` under the image; Mott uses `FIGURE 1–28` in blue small caps plus a one-sentence caption. For a lesson diagram, a short plain caption under the figure is enough (`Figure 2  Free-body diagram of the joint at B`).
- Do not use Arial-black display type, comic fonts, or all-caps variable names. A Times / Times New Roman / STIX / Computer Modern / TeX Gyre Termes look is closest to the books. In matplotlib: `plt.rcParams.update({"font.family": "serif", "mathtext.fontset": "stix", "font.size": 11})`.

---

## 8. Dimension and angle style

- Dimension lines are thin, parallel to the length being measured, with **short filled arrowheads at both ends** (or a filled arrowhead at each end facing inward). If the space is tight, the arrows sit outside and the dimension line is a short bar between witness lines.
- Witness (extension) lines are thin, start just off the body, and overshoot the dimension line by a small amount. They do not touch the body outline.
- The value (`2 m`, `l`, `x`) sits **above** a horizontal dimension and to the side of a vertical one, with a thin space. Variables italic, units upright.
- A chain of dimensions along a beam (Meriam sample problem 5/14) uses a single baseline with ticks at the intermediate points (`x` and `l` on the same line).
- Angles: thin arc, radius large enough to read, label in the wedge. Degree symbol as `25^\circ`, not "25 degrees".

---

## 9. Beams, distributed loads, shear and bending-moment diagrams

- Beams are long, rounded-corner or sharp rectangles, filled pale blue-grey (Meriam) or left as a double line (Hearn / Darbyshire). Depth is small compared with length (about 1:10 to 1:16 in the figure).
- A uniformly or sinusoidally distributed load is a **row of short parallel red arrows**, heads down (or normal to the beam), standing on the top face, often with a red curve through the arrow tails and a light pink fill between the curve and the beam (`w`, `w_0`).
- Supports follow the conventions in §6. On a loaded-beam **setup** drawing the wall or roller can still be shown; on the **FBD** they become `V_0`, `M_0`, `R`, etc.
- **Shear force and bending moment diagrams** sit directly under the beam, sharing the same horizontal scale:
  - a thin black horizontal baseline with `0` at the left,
  - vertical dashed section lines dropped from load or support points,
  - the V or M diagram as a black (or dark) polyline / curve,
  - **light red/pink fill** between the curve and the baseline in Meriam; Darbyshire leaves the diagram unfilled and labels the values (`-5 kN`, `-10 kNm`) on the plot,
  - axis labels italic (`V / w_0 l`, `M / w_0 l^2`, or simply `V`, `M`),
  - sign convention stated in the caption or a short note (positive V and M in the sense used in the algebra).
- Hearn's older style is a tiny black line beam with a row of small downward arrows for UDL and closed arrowheads for reactions — fine as a compact "equation figure", but for lesson diagrams prefer the Meriam/Darbyshire scale.

---

## 10. Free-body diagrams specifically

A lesson FBD should look like the **right-hand column** of Meriam Fig. 3/2:

1. Draw only the isolated body, in the same orientation as the setup drawing.
2. Replace every removed support or contact with the appropriate arrows (§6).
3. Include the weight `W = mg` (or `W`) at the mass centre, downward, unless the problem says weight is negligible.
4. Put a small dashed `x`–`y` axis set in a clear corner of the figure, aligned with the axes used in the equations.
5. Label every arrow. Known magnitudes can be written as numbers with units (`200 N`); unknowns stay symbolic (`T_A`, `B_x`).
6. Do not draw the discarded supports, the floor, or the rest of the structure on the FBD.
7. Keep the body fill pale and the arrows the strongest visual element (red in Meriam).

A particle FBD (Hibbeler p.90, Mott p.83) can shrink the body to a **heavy dot** at the joint, with arrows radiating from it. That is correct and often clearer for concurrent-force problems.

---

## 11. Thermo and fluid diagrams (when needed)

- **Çengel process / first-law figure:** a simple rectangular "system" with a peach fill and a slightly darker border, optionally a 3D extrusion. Devices inside (resistor, paddle wheel, piston) are simple icons, not realistic renderings. Blue or red arrows cross the boundary and are labelled `Q`, `W_{\mathrm{in}}`, `\Delta E = 5\,\mathrm{kJ}`. Adiabatic or insulated walls can be a double line or a hatched boundary, with `(Adiabatic)` in small type on the box. White background, no axis frame.
- **Schaum / Bird fluid figure:** monochrome line drawings; pipes are two parallel lines or a centreline with a circle end-view; flow is a few small solid arrowheads along the pipe; manometer tubes are thin vertical lines with a fluid level; labels such as `p_1` (static pressure) sit above the instrument. No colour required.
- Streamlines, if used, are thin, evenly spaced, slightly curved, with one or two small arrowheads showing sense.

---

## 12. What not to do

- No neon colours, no thick marker-pen arrows, no 3D isometric bolts and nuts unless the textbook figure itself is pictorial.
- No grey gradient backgrounds, no boxed drop-shadows around the figure, no screenshot chrome.
- No open (unfilled) arrowheads, no "computer-axe" arrows, no arrows that change width along the shaft.
- No mixing Meriam red arrows with Mott blue arrows in the same figure.
- No grid (except when the figure *is* a graph — then use a light grey grid, as in the Meriam Dynamics speed–resistance plot, with a red curve and filled markers).
- No handwriting or "sketch" fonts. The books are typeset, not whiteboard photos.
- Do not add a title inside the axes area. Caption goes underneath.

---

## 13. Matplotlib starting point

A reasonably close default:

```python
import matplotlib.pyplot as plt
from matplotlib.patches import FancyArrowPatch, Rectangle, Circle, FancyBboxPatch, Polygon
from matplotlib.lines import Line2D

RED = "#C41212"
BODY = "#D4DEE6"
BODY_EDGE = "#3A3A3A"
AXIS = "#222222"
HATCH = "#8E8E86"

plt.rcParams.update({
    "font.family": "serif",
    "mathtext.fontset": "stix",
    "font.size": 11,
    "axes.linewidth": 0,
    "figure.facecolor": "white",
    "savefig.facecolor": "white",
    "savefig.dpi": 150,
})

def force_arrow(ax, tail, head, color=RED, lw=2.2, mutation_scale=16):
    ax.add_patch(FancyArrowPatch(
        tail, head, arrowstyle="-|>", mutation_scale=mutation_scale,
        lw=lw, color=color, shrinkA=0, shrinkB=0,
        joinstyle="miter", capstyle="butt", zorder=5,
    ))

# axes: white, equal aspect, no frame, no ticks
# ax.set_aspect("equal")
# ax.axis("off")
```

SVG equivalent: black/red `#C41212` strokes, `stroke-linecap="butt"`, `stroke-linejoin="miter"`, filled polygon arrowheads, italic `<text font-style="italic" font-family="Times New Roman, Times, serif">`, dashed axes as `stroke-dasharray="5 3"`.

---

## 14. Variations, book by book (short)

| Book | Use when | Difference from the dominant style |
|---|---|---|
| Meriam Statics / Dynamics 9e | Default for statics, dynamics, FBDs, beams | Red vectors, pale-blue bodies, teal figure pills, dashed axes, pink-filled V/M plots |
| Hibbeler Statics 12e | Alternative statics, especially particle FBDs and component triangles | Black FBD arrows; light-blue shaded component triangles; bold italic vectors; often a photo next to a tiny FBD |
| Mott 7e | Strength of materials, cables, combined stress | Blue arrows, little body fill, separate scaled vector triangle, blue figure labels |
| Çengel Thermo 9e | First law, control volumes, cycles | Pictorial coloured system boxes, labelled Q/W arrows, not abstract FBDs |
| Wiggert & Potter / Giles Schaum | Fluids when Çengel Fluid is unavailable | Mostly monochrome line diagrams, compact, lots of labels |
| Darbyshire & Gibson | SFD/BMD and introductory statics | Thin black beam and diagrams, dashed blue section lines, values written on the plot |
| Hearn 3e, Hannah & Stephens, Hannah & Hillier | Older UK worked examples | Small monochrome column figures, thin ink, minimal colour |
| Bird *Science and Mathematics* | Concurrent forces drawn to scale | Black arrows, a drawn scale bar (`Scale 0 40 80 120 N`), dashed construction lines, angles in the vector diagram |
| Ivanoff | TAFE-style intro mechanics | Similar to monochrome UK/McGraw-Hill; use only if the lesson is taken from that book |
| Bolton 6e | Broad BTEC engineering science | Scanned pages; diagrams are simple textbook line work in the same family as Bird |

When in doubt, copy Meriam.

---

## 15. Implementation tokens for the app (SVG/React)

These are binding for `src/diagrams/theme.ts`:

```ts
export const diagramTheme = {
  ink: '#1A1A1A',            // body outlines, text
  inkSoft: '#333333',
  bodyFill: '#D4DEE6',       // Meriam pale steel blue
  force: '#C41212',          // all force/moment vectors (Meriam default)
  forceLoadFill: '#F7C5C7',  // distributed-load fill, V/M plot fill
  axis: '#222222',           // dashed axes, dimension lines
  hatch: '#8E8E86',          // ground/wall hatch
  fluidWater: '#4A90C3',     // water
  fluidOil: '#E2B33C',       // oil (Schaum-style fluids use outline + light fill)
  mercury: '#9AA3AB',
  figureTag: '#17706F',      // teal FIGURE pill (darkened for AA with white text)
  grid: '#E3E6EA',           // graphs only
  // Çengel control-volume style (thermo/fluids process schematics only)
  cvFill: '#F0C7A8', cvRim: '#C98A62', energyPanel: '#C9A0C0', heatArrow: '#C41212', workArrow: '#2F6FBF',
  stroke: { thin: 1, medium: 1.6, heavy: 2.6 }, // px at 1x in a 600-px-wide viewBox
  dash: { axis: '6 4', hidden: '4 3', centre: '12 3 2 3' },
  font: { family: '"STIX Two Text", "Times New Roman", Times, serif', size: 15, italicVariables: true },
} as const;
```

Accessibility overrides (still binding): every colour-coded meaning must also be carried by
shape or label (arrowhead + label for forces, hatch pattern for fluids), text contrast ≥ 4.5:1,
and non-text graphics ≥ 3:1 against white. `#C41212` on white = 6.1:1 ✔; the teal figure pill uses `#17706F` (white text 5.9:1, not the sampled `#1F8A8A`, which is only 4.1:1); `#D4DEE6` is only a
fill (outline it with `ink`). A high-contrast mode swaps fills to white and thickens strokes
by 1.5×.

Style by topic (summary): **Meriam** for statics, dynamics, beams, FBDs, centroids, stress and
strain; **Schaum (monochrome line art, light fills)** for fluids (manometers, tanks,
barometers, dams); **Çengel** for thermodynamic control volumes and heat-transfer process
schematics; **AS/NZS IEC 60617** symbols for circuits (black line work, red only for current
or force annotation arrows); **AS 1100** conventions for orthographic and isometric drawings
(black line work, standard line types, no fills).
