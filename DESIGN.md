# Design spec — Ramshackle

Updated: 2026-12-26
Sources: no brand guide exists. Drawn from mountain huts and sheepfolds: painted boards, one nail each, brass bells, felt, alpenrose.

## Idea
The interface is knocked together the way the towers are. Every button, sign and panel is a painted board that is slightly out of square and hangs from a brass nail. Headlines are not set in a typeface: each letter is assembled from boards by a small generator (`src/ui/planks.js`), and the same boards, with thickness, are the 3D letters on the title screen, where a ram can knock them down.

**The one bold thing** is that lettering. Everything round it is flat paint and plain words.

## 1. Tokens

### Colour
| Token | Value | Use |
|---|---|---|
| `--bark` | `#2a1820` | Text on light boards, dark boards. The colour of a black sheep, not a neutral |
| `--bark-2` | `#5b3e49` | Second text on light boards |
| `--veil` | bark at 62% | Behind a sign when play is paused |
| `--snow` | `#f4f9fa` | Light boards, text on dark or coloured boards |
| `--snow-2` | `#d3e3e8` | Pressed or empty parts of a light board |
| `--rose` | `#d2235a` | Alpenrose: the one main action on a screen |
| `--rose-2` | `#a01542` | The same, pressed |
| `--brass` | `#ffbf30` | Nails, rung bells, earned marks, focus ring |
| `--spruce` | `#0d6658` | Clover, second action |
| `--place` | per place | Level boards and the place's sign |

| Place | `--place` | `--place-2` | Light |
|---|---|---|---|
| Larkrise | `#1f7a4d` | `#155c39` | Spring morning, meadow |
| Rustholt | `#b3431b` | `#8a3012` | Autumn, last hour of sun, larches |
| Hoarfell | `#2463a8` | `#194a80` | Glacier under a pale winter sun |
| Emberhorn | `#6a3fa0` | `#4f2c7c` | Night above the clouds, aurora, lanterns |

### Typography
| Token | Setting | Size / line height | Use |
|---|---|---|---|
| Plank letters | generated SVG | clamp(34px, 7vw, 84px) high | Screen headlines, place names, results |
| `--type-ui` | Commissioner, weight 640, FLAR 60 | 18 / 1.25 | Buttons, choices |
| `--type-body` | Commissioner, weight 460, FLAR 0 | 16 / 1.45 | Sentences |
| `--type-num` | Commissioner, weight 760, FLAR 100, tabular | 20–44 / 1 | Racket, counts, level numbers |
| `--type-small` | Commissioner, weight 560 | 14 / 1.3 | Captions. Nothing is smaller than 13px |

### Spacing and layout
Steps: 4, 8, 12, 16, 24, 32, 48. Boards sit at the edges of the screen and leave the middle to the scene. Text is left aligned; only the results sign is centred. Safe-area insets are always added.

### Shape and depth
Boards: four corners each moved by 0–5 px (`clip-path`, seeded per element, so a board keeps its shape). A 4 px darker lower edge gives thickness. No rounded rectangles, blur, soft shadows or gradients on boards.

### Motion
| Token | Value | Use |
|---|---|---|
| `--t-press` | 90 ms | Board tilts 1.5° on its nail when pressed |
| `--t-hang` | 420 ms, `cubic-bezier(.3, 1.5, .5, 1)` | A sign drops and swings once as it appears |

One moment per screen: the sign arriving. In play, the scene does the moving.

## 2. Components and patterns
- **Board button**: paint, 4 px edge, nail at the left end, label left aligned. Hover lightens. Focus: 3 px brass ring with a bark gap.
- **Round tools** (pause, restart, sound): square boards of 48 px with one line icon.
- **Level board**: number, and three marks below it: bell, crook, clover. Earned marks are brass; the rest are holes in the board. A locked board is face down, showing two nails.
- **Results sign**: headline in planks, three marks with their meaning in words, racket, then Next (rose), Again and Levels.
- **Hint line**: one sentence at the bottom, in the first levels and when a new ram appears. It leaves when the player does what it says.

## 3. Avoid
No wood-grain textures on interface boards, no pill buttons, no glossy candy buttons, no star ratings, no all-caps labels, no glass panels, no gradients on boards, no confetti.

## 4. Accessibility
Text contrast at least 4.5:1. Targets at least 44 px. Focus always visible. With reduced motion: signs appear without the swing, no camera shake, no slow motion. State is never shown by colour alone: rung bells also change in the counter. All text is DOM text or has a text alternative.

## 5. Themes
One theme. Each place sets `--place` and `--place-2`.

## 6. Gaps
None known.
