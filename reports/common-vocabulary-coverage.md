# Common vocabulary coverage analysis

Date: 2026-12-11

## Scope and sources

This is an editorial coverage analysis, not an automatic migration plan. It compares the
current 7.000-entry VY Lexico catalog with:

- `vy-englishimmersion/public/data/dictionary2000.json`: 4.777 rows, of which 1.000 are tech terms. After removing tech terms and deduplicating repeated lowercase words, the reference has 2958 unique non-tech words with CEFR labels.
- American Oxford 3000 and 5000 lists from `ittuann/The-Oxford-5000-Word-Lists`, used as learner-oriented reference sets.
- Google 10.000 English frequency list from `first20hours/google-10000-english`, used only as a rough low-frequency signal for replacement review.
- `tools/pronunciation/data/cmudict.dict` was verified byte-identical to upstream `cmusphinx/cmudict` master at analysis time (SHA-256 `81917843c7f44ce2b094ac63873c2c7a4cf802040792c455ba3ca406891c3d22`). It is a pronunciation source, not a common-vocabulary selection source.

Exact matching is case-insensitive. A small conservative set of British/American spelling
variants was treated as covered when the current catalog contains the counterpart
(examples: `colour`/`color`, `centre`/`center`, `analyse`/`analyze`). This does not mean
the app should necessarily store both spellings.

## Headline findings

The user's report is confirmed: the current catalog is large, but it is not well aligned
with common learner vocabulary.

- `remember` is absent from every file in `src/data/lexicon/` and from the sprite index.
- Other high-frequency A1 words absent include `good`, `know`, `friend`, `food`, `computer`, `important`, `water`, `time`, `school`, `cat`, `dog`, `answer`, `read`, `write`, `speak` and many others.
- Against the deduplicated non-tech reference dictionary, the catalog covers only 1647 of 2958 unique words (55.7%). Missing after spelling-variant adjustment: **1311**.
- Against the American Oxford 3000 list, exact missing entries: **1303 of 2972** (43.8% missing; coverage 56.2%).
- Against the American Oxford 5000 list, exact missing entries: **2575 of 4946** (52.1% missing; coverage 47.9%).

## Missing reference words by CEFR

| CEFR | Reference unique words | Covered | Missing | Coverage |
|---|---:|---:|---:|---:|
| A1 | 883 | 551 | 332 | 62.4% |
| A2 | 791 | 482 | 309 | 60.9% |
| B1 | 686 | 343 | 343 | 50.0% |
| B2 | 598 | 271 | 327 | 45.3% |


Total missing by level: A1=332, A2=309, B1=343, B2=327.
Critical beginner gap (A1+A2): **641 words**.
Full non-tech reference gap through B2: **1311 words**.

## Missing word categories after spelling-variant adjustment

| CEFR | Core function | Single lexeme | Calendar/acronym/capitalized | Multiword/hyphenated |
|---|---:|---:|---:|---:|
| A1 | 24 | 279 | 25 | 4 |
| A2 | 4 | 300 | 0 | 5 |
| B1 | 0 | 342 | 0 | 1 |
| B2 | 0 | 326 | 0 | 1 |


Totals: core function=28, single lexeme=1247, calendar/acronym/capitalized=25, multiword/hyphenated=11.

Interpretation:

- The critical A1+A2 gap is dominated by real single-word vocabulary, not only function words.
- The calendar/acronym group is mostly months, weekdays and acronyms such as CD/DVD/TV/OK.
- Multiword items such as `have to`, `used to` and `ice cream` do not fit the current single-word-only schema and need a separate editorial decision.

## Replacement capacity inside the current catalog

The catalog already has 7.000 entries, so adding these words without replacement would
change the product's fixed-size shape and invalidate sprite/spec assumptions. Fortunately,
there is substantial low-frequency material available for editorial review:

| Current level | Entries | Outside American Oxford 3000 | Outside American Oxford 5000 | Outside Oxford 5000 and Google 10k |
|---|---:|---:|---:|---:|
| basic | 2334 | 946 | 733 | 557 |
| intermediate | 2333 | 2068 | 1687 | 1526 |
| advanced | 2333 | 2317 | 2209 | 2131 |


This means replacement capacity is not the bottleneck. Even `basic` has hundreds of entries
outside both reference sets, while elementary words such as `good`, `know`, `food`, `friend`,
`water`, `time`, `cat` and `dog` are absent. These candidates must not be removed
automatically: frequency lists undercount concrete learner nouns and useful thematic vocabulary.
The right process is editorial review in batches.

## Recommended answer to “how many words need to be added?”

Recommended phased target, preserving exactly 7.000 total entries:

1. **P1 — A1+A2:** 641 missing reference words. This is the urgent beginner/common-core gap.
2. **P2 — B1:** 343 additional missing words.
3. **P3 — B2:** 327 additional missing words.

Total through B2: **1311 missing reference words**. A smaller exact-match
cross-check against American Oxford 3000 gives **1303 missing entries**, so a practical
planning estimate is **about 1.300 common words** that should enter the catalog over time,
mostly by replacing low-value items rather than expanding beyond 7.000.

Suggested editorial order:

1. Start with A1 single lexemes and core function words.
2. Review calendar/month/day/acronym policy explicitly because `LEX-R02` currently requires lowercase IDs.
3. Decide whether multiword entries are in scope; the current catalog has zero entries with spaces.
4. Normalize the dialect policy (American vs British spellings) before import.
5. Use the reference dictionary as a source of POS/CEFR hints, but review translations manually: some are imperative or context-specific rather than dictionary-neutral (example: reference `remember` has `lembre-se`, while the neutral gloss should be closer to `lembrar, recordar`).

## Detailed data

- Missing candidates: `reports/common-vocabulary-missing.tsv`
- Columns include POS, CEFR, category, priority, reference translation, Oxford membership and Google 10k rank.
- This file is a review queue, not a list approved for automatic import.
