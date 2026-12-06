# Art direction: "Ink-doodle × Apple quiet"

## What the reference style is

The reference images are **brush-pen editorial doodle portraits**. They sit near the zine and editorial illustration of Jean Jullien and the Korean/Japanese "ugly-cute" doodle portrait trend. What I picked out of the images:

| Element | How it's drawn |
|---|---|
| Lines | One black brush pen. Strokes are ~5–7% of the head's width and slightly uneven, as if drawn fast in one go. Line ends are round. |
| Hair | A **solid black block** with no inner detail. The silhouette carries the character. |
| Eyes | **Round dots**. Some have big round glasses: two plain circles and a bridge. |
| Nose / mouth | One short stroke each: a hooked nose and a small curved mouth. |
| Cheeks | A **pink oval** with 2–3 diagonal hatch strokes across it. This is the style's signature. |
| Background | A **coral/salmon rectangle** with uneven dry-brush edges, smaller than the frame. The character overlaps its edge. |
| Character fill | **Pure white**. It knocks out the coral, so there are only 3 colours on the page: black, white and coral, plus blush pink. |
| Composition | Head and shoulders, centred, with plenty of empty space. No shadows, no gradients. |

## Mixing in Apple-modern

The illustration is the **one loud thing on each screen**: a coral poster with a character at the top of every page. Everything else stays quiet:
- Lots of white space. One clear number per box. A short word in place of a sentence.
- Ink-line icons (the same brush pen) instead of emoji.
- A 2px black border instead of a shadow. Large radii (Apple-like) where needed.
- Short text only. Details sit behind a tap (progressive disclosure).

## Tokens

| Token | Hex | Used for |
|---|---|---|
| ink | `#000000` | lines, text, active buttons |
| paper | `#FFFFFF` | page background, character fill |
| coral | `#F28C7E` | poster rectangles, the active tab |
| blush | `#FFA3B5` | cheeks, small accents |
| deep | `#0A2A8F` | music page (water) |
| calm / busy / packed | `#2FB36D` / `#F4B400` / `#E5432F` | status only (crowds, dust) |

Type:
- **Itim** (hand-lettered) for big words and headlines.
- **IBM Plex Sans Thai** for body text, numbers and UI.

## Rules
1. Use only the colours above. Status colours appear only when they carry meaning.
2. Ink lines go through the `ink` filter (light displacement) so they look hand-drawn. The poster rectangle uses the `rough` filter (heavier).
3. Don't copy existing characters or IP. Every character is drawn new in this style.
4. Respect `prefers-reduced-motion`. The water animation must hold still when it's on.
