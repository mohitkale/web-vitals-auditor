---
name: compare-lighthouse-reports
description: Compare Lighthouse reports from before and after a change and write a Markdown summary for a pull request. Use this when the user asks whether a change made a page faster or slower, wants before-and-after performance numbers, or needs proof of a performance fix for a pull request.
allowed-tools: Read Glob
---

# Compare Lighthouse reports from before and after a change

Turn saved Lighthouse JSON reports into a short Markdown table that can be pasted into a pull request. The script does the arithmetic, so do not calculate changes yourself.

## Inputs

The user names the report files for each side. The script takes them like this: `--before before-1.json before-2.json before-3.json --after after-1.json after-2.json after-3.json`.

If either side is missing, list `./lighthouse-*.json` and ask the user which reports belong to which side. Do not guess from file dates.

## Workflow

1. Confirm there are reports for both sides, all for the same page and the same form factor. Compare mobile and desktop separately.
2. Run the script. The script is in this skill's folder. Replace `<skill-folder>` with the full path of the folder that holds this file, and run it from the user's project so that relative paths still work:

```bash
node "<skill-folder>/scripts/compare-reports.js" --before <files> --after <files>
```

3. Show the output unchanged, in a Markdown code block so the user can copy it.
4. Add one or two sentences outside the block about what the result means. If the user has the diff open, name the change that probably caused it, and say that it is an inference.

## Reading the result

| Result | Meaning |
|---|---|
| Better, Worse | At least 3 runs per side, the ranges do not overlap, and the difference is large enough to matter |
| No clear change | The difference is tiny, or it is within the variation between runs |
| Not enough runs | The numbers differ, but fewer than 3 runs per side cannot show that the change caused it |

Lighthouse results vary even when nothing changed. The Lighthouse team recommends [comparing aggregates of several runs](https://github.com/GoogleChrome/lighthouse/blob/main/docs/variability.md); a median of 5 runs is twice as stable as a single run.

## If there are not enough reports

Tell the user how to collect them. Run audits one at a time, because parallel runs slow each other down:

1. On the old version, run Lighthouse 3 to 5 times, either with the `lighthouse-audit` skill or with this command, using a new file name each time:

```bash
npx --yes lighthouse@13.9.1 "<url>" --form-factor=mobile --output=json --output-path=./before-1.json --chrome-flags="--headless=new" --quiet
```

2. Switch to the new version, or its preview URL, and do the same.
3. Run this skill again with both sets.

Both sides need the same Lighthouse version, machine, and type of server. Comparing a local build with a live site measures the hosting as much as the change.

## Do not

- Do not report "Not enough runs" or "No clear change" as an improvement, even when the numbers look better.
- Do not post the result to a pull request yourself unless the user asks for that.
- Do not leave out metrics that got worse.
- Do not describe the result as real-user performance. It is lab data.
