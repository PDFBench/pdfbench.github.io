# PDFBench leaderboard

[Live site](https://pdfbench.github.io/) · [Paper](https://arxiv.org/abs/2505.20346v3) · [Benchmark code](https://github.com/PDFBench/PDFBench) · [Submit results](submissions/README.md) · [JSON template](static/submission.json)

## Preview

Run `python3 build.py` with Python 3.10 or newer. Open `dist/index.html` locally or run `python3 -m http.server 8000 --bind 127.0.0.1 --directory dist`. The root `index.html` is the build template. The preview needs only the standard library. All assets are local. Drag the illustrative 3D ribbon or focus it and use the arrow keys. Double-click, press Home or use the reset button to restore the original view.

## Data sources

- [Paper v3](data/paper.json) contains the 40 model and task combinations in [Appendix E, Tables 6–11](https://arxiv.org/html/2505.20346v3#A5). Each reported score is stored as `[mean]` or `[mean, reported variation]`. An absent key represents a dash in the source table.
- The [site archive](data/archive.json) records 37 older diversity values from [0f5508d](https://github.com/PDFBench/pdfbench.github.io/blob/0f5508d8f4a9e6c1dfa1e98de2c4d18636b13cf9/index.html). The browser reconstructs that version by applying those values and omitting the three GPT-5 rows added in v3. The two snapshots preserve all 1,205 and 1,304 reported cells respectively.
- [Community submissions](submissions/) use `pdfbench-2` and are grouped by task, dataset digest, sample count and candidates per sample. The reviewer checks model revisions, reported exclusions, units and protocol details against public evidence.

## Publish on GitHub Pages

1. In **Settings → Pages → Build and deployment**, use **Deploy from a branch** with `main` and `/ (root)`. Jekyll reads aggregate JSON files from `submissions/` and uses `_includes/results.json` for both the HTML and downloadable data.
2. Confirm that `@Knlife` has explicit write access or replace the account in [CODEOWNERS](.github/CODEOWNERS) with the responsible maintainer or team.
3. Configure a ruleset for `main` requiring a pull request, code owner review, dismissal of stale approvals and the `validate` status check. Restrict bypass rights as appropriate. CODEOWNERS alone requests review without requiring approval.
4. Wait for the read-only [validation workflow](.github/workflows/pages.yml), review the evidence and merge approved PRs. GitHub Pages rebuilds from `main` automatically. To recover an earlier result, revert the corresponding submission and merge the change.

The validator rejects malformed or duplicate entries, unexpected fields, invalid score ranges, non-finite data, and invalid evidence URLs. It never fetches submitted links or runs model code. The repository owner checks the underlying evidence before approval.

## Attribution

The original page drew on [Nerfies](https://nerfies.github.io) and [ProteinBench](https://proteinbench.github.io). Its content retains the [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) attribution. See [LICENSE](LICENSE) for the repository license. Font files are distributed with the [Inter](static/fonts/inter-LICENSE.txt) and [Source Serif 4](static/fonts/source-serif-4-LICENSE.txt) licenses. The ribbon is a procedural illustration with a static AI-generated fallback. It does not represent a measured structure.
