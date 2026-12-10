# Teaching: Day 3 Deck and Speaker Notes

- `Day3_Agentic_Gaming_on_Sui.pptx`: 13 editable slides with presenter notes.
- `Day3_Agentic_Gaming_on_Sui.pdf`: the same deck rendered with the real fonts.
- `day3-speaker-notes.md`: before-class checks, run of show, what was verified, sources, and the notes for every slide.

## Rebuild

```sh
pnpm slides                                           # pptx + speaker notes

PYTHON=/path/to/python-with-pymupdf pnpm slides:pdf   # macOS only: Quick Look + Chrome
```

`pnpm slides:pdf` asks Quick Look for an HTML preview of the pptx, rasterises the shapes Quick Look stores as PDFs (`render-quicklook.py`, needs PyMuPDF), injects the fonts from `fonts/`, and prints the PDF in Chrome. Set `SHOTS=<dir>` to keep one PNG per slide for checking. Look at every PNG: Quick Look once drew one slide's card on another, and a fresh render fixed it.

## The style kit

`deck-kit.cjs` and `render-quicklook.py` are copied unchanged from the November Day 3 deck (Ferry): DM Sans and JetBrains Mono, dark `07080F`, paper `F4F5F8`, blue `2338FF`, periwinkle `A3B2FF`, mono `[ EYEBROW ]` labels. Fonts are under the SIL Open Font License; the licences are in `fonts/`. `assets/app-desktop.png` is a 1440x900 screenshot of the app taken on 10 December after 109 rounds, with the live stream on and the AI agents on the leaderboard.

## Day 3 specifics

The deck is built around one question: what does it take to build a game AI agents can play on Sui? After a dated "why now" (DeepMind and EVE, Basecamp's Agent Pass and Rooms, allowances on mainnet, Sui's Rooms post, Mysten's skills) and the whole stack on one page, there is one slide per layer: 0 your coding agent, 1 rules, 2 fair dice, 3 wallet, 4 budget, 5 brain, 6 eyes, 7 scoreboard. Then one command per layer and a tournament, and the six things we hit building it. Slides stay in plain words because many in the room do not write Move; the Move and TypeScript detail is in the speaker notes and the repo. Every number comes from the testnet runs and checks of 4 and 10 December 2026; the digests are in the speaker notes, the root README and agents/README.md.
