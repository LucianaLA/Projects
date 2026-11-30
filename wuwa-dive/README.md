# WuWa Krillion

Daily Wuthering Waves trivia, Krillion-style.

## Add a new day
Edit data/prompts.json and add an entry with `"id": "YYYY-MM-DD"` and a `prompts` array.
If today has no entry, the game falls back to the first entry in the file.

## Tiers and points
- plankton: 10
- schooler: 25
- deep_cut: 50
- rare: 75
- one_in_a_krillion: 100

## Run locally
fetch() will fail on file:// URLs, so serve over HTTP:
  python -m http.server 8000
Then open http://localhost:8000
