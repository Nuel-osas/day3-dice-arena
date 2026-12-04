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

`deck-kit.cjs` and `render-quicklook.py` are copied unchanged from the November Day 3 deck (Ferry): DM Sans and JetBrains Mono, dark `07080F`, paper `F4F5F8`, blue `2338FF`, periwinkle `A3B2FF`, mono `[ EYEBROW ]` labels. Fonts are under the SIL Open Font License; the licences are in `fonts/`. `assets/app-desktop.png` is a 1440x900 screenshot of the live site taken on 4 December after 67 rounds.

## Day 3 specifics

The deck follows the class rhythm: what agentic coding and agentic gaming are and why now, setting up the agent in three layers (skills, the Sui docs MCP server, an agent config), which skills and why not all 31, what a bad setup writes against a good one, the abort attack and the four randomness rules, the arena as objects, agents as players, the live demo, hands on, take home. Every number on the slides comes from the testnet run and the checks of 4 December 2026; the digests are in the speaker notes and the root README.
