# Submit a result

Fork the site and add a single file named `submissions/org-model-revision-task.json`. Use lowercase letters, digits, dots, underscores and hyphens in the filename. Each file describes one complete aggregate run.

Start with the [JSON template](../static/submission.json) or download it from **Submit results** on the [leaderboard](https://pdfbench.github.io/). Replace all example values with the published model identifier, immutable revision, task, dataset digest, counts, public report URL and your measured scores. Never upload your run directory.

This fictional example is for syntax only. Use `molinst`, `go`, `ipr` or `ipr_go`. Each value is `[mean]` or `[mean, sample standard deviation]` in the displayed units. Use the exact case-sensitive keys in [the paper snapshot](../data/paper.json). Omit unreported metrics. Do not fill missing observations with zero. The dataset fingerprint covers the ordered sample IDs, instructions and references.

Run `python3 build.py` from the repository root and preview `dist/index.html`. Open a PR against `main` and complete the [review checklist](../.github/pull_request_template.md). Link to evidence for the split, model version, protocol, coverage and scores. The URL must use HTTPS without credentials, a custom port or a query string. The validator checks format, numeric ranges and duplicate submissions. The reviewer checks provenance and scientific comparability. After approval and merge, GitHub Pages publishes the result under **Community**.
