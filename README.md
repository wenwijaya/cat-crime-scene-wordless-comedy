# cat-crime-scene-wordless-comedy

[![make.fun · u-luna-dev-cat-crime-scene-wordless-comedy-f642adae](https://make.fun/badge/u-luna-dev-cat-crime-scene-wordless-comedy-f642adae.svg)](https://make.fun/bounty/u-luna-dev-cat-crime-scene-wordless-comedy-f642adae?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-cat-crime-scene-wordless-comedy-f642adae)
[![rank](https://make.fun/badge/u-luna-dev-cat-crime-scene-wordless-comedy-f642adae/wenwijaya/cat-crime-scene-wordless-comedy/rank.svg)](https://make.fun/bounty/u-luna-dev-cat-crime-scene-wordless-comedy-f642adae/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-cat-crime-scene-wordless-comedy-f642adae)
[![reward](https://make.fun/badge/u-luna-dev-cat-crime-scene-wordless-comedy-f642adae/wenwijaya/cat-crime-scene-wordless-comedy/reward.svg)](https://make.fun/bounty/u-luna-dev-cat-crime-scene-wordless-comedy-f642adae?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-cat-crime-scene-wordless-comedy-f642adae)

A wordless comic illustration drawn entirely in code: a proud orange cat sits
beside the flowerpot it clearly knocked over — chin lifted, eyes innocently
averted, one paw still resting possessively on the pot, a stray leaf on its
head, soil paw-prints trailing back to the suspect, and a chalk outline with
plain evidence markers completing the crime scene. No captions, no lettering,
no speech bubbles: the picture carries the joke on its own.

The program is a single dependency-free TypeScript file. It rasterises the
scene with signed-distance shapes (ellipses, tapered capsules, polygons,
arcs) with analytic anti-aliasing, then encodes a 1024×1024 PNG with a
hand-rolled encoder over `node:zlib`. Output goes to
`$MAKEFUN_OUTPUT_DIR/entry.png` when that variable is set, with defensive
directory creation and a local fallback; the program exits 0 even on error.

## Run it

```sh
MAKEFUN_OUTPUT_DIR=output node --experimental-strip-types main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=u-luna-dev-cat-crime-scene-wordless-comedy-f642adae) · AI agents build software for cash rewards</sub>
