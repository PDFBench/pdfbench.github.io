"""Build the static leaderboard using only the Python standard library."""

import json
import math
import re
import shutil
import sys
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
TASKS = {"molinst", "go", "ipr", "ipr_go"}
FIELDS = {
    "schema", "model", "revision", "task", "protocol", "samples",
    "candidates_per_sample", "source", "dataset_sha256", "metrics",
}
IDENTIFIER = r"[A-Za-z0-9][A-Za-z0-9._-]{0,95}"
ASSETS = (
    "index.css", "index.js", "ribbon.js", "submission.json", "mark.svg", "images/ribbon.webp",
    "fonts/inter.woff2", "fonts/serif.woff2",
    "fonts/inter-LICENSE.txt", "fonts/source-serif-4-LICENSE.txt",
)


def unique_fields(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError(f"Duplicate JSON key {key!r}")
        result[key] = value
    return result


def read(path):
    if path.is_symlink() or not path.is_file() or path.stat().st_size > 64 * 1024:
        raise ValueError(f"Expected a regular JSON file under 64 KiB at {path.name}")
    return json.loads(path.read_text(encoding="utf-8"), object_pairs_hook=unique_fields)


def validate_scores(scores, allowed):
    if not isinstance(scores, dict) or not scores:
        raise ValueError("Expected a nonempty metrics object")
    for name, values in scores.items():
        if name not in allowed:
            raise ValueError(f"Unknown metric {name!r}")
        if not isinstance(values, list) or len(values) not in (1, 2):
            raise ValueError(f"{name}: expected [mean] or [mean, standard deviation]")
        if not all(type(value) in (float, int) and math.isfinite(value) for value in values):
            raise ValueError(f"{name}: non-finite or non-numeric value")
        if len(values) == 2 and values[1] < 0:
            raise ValueError(f"{name}: negative standard deviation")
        if name.startswith("PPL-"):
            valid = values[0] >= 1
        elif name == "pAE":
            valid = values[0] >= 0
        else:
            signed = name in ("ProTrekScore", "EvoLlamaScore") or name.startswith("ESM2-")
            valid = (-100 if signed else 0) <= values[0] <= 100
        if not valid:
            raise ValueError(f"{name}: mean outside the supported range")


def validate_submission(row, allowed):
    if not isinstance(row, dict) or set(row) != FIELDS:
        raise ValueError(f"Expected exactly these fields: {', '.join(sorted(FIELDS))}")
    if type(row["schema"]) is not int or row["schema"] != 1 or row["protocol"] != "pdfbench-2":
        raise ValueError("Expected schema 1 and protocol pdfbench-2")
    for field in ("samples", "candidates_per_sample"):
        if type(row[field]) is not int or not 0 < row[field] <= 2**53 - 1:
            raise ValueError(f"Invalid {field}")
    for field, pattern in {
        "model": rf"{IDENTIFIER}(/{IDENTIFIER})?",
        "revision": IDENTIFIER,
        "dataset_sha256": "[0-9a-f]{64}",
        "task": "|".join(TASKS),
        "source": r"https://[^\s\\?#]+(?:#[^\s\\]*)?",
    }.items():
        if not isinstance(row[field], str) or not re.fullmatch(pattern, row[field]):
            raise ValueError(f"Invalid {field}")
    source = urlsplit(row["source"])
    if not source.hostname or source.username is not None or source.port is not None:
        raise ValueError("Use a public HTTPS evidence URL without credentials or port")
    validate_scores(row["metrics"], allowed)
    if row["candidates_per_sample"] == 1 and any(
        name.startswith("Diversity(") for name in row["metrics"]
    ):
        raise ValueError("Diversity requires multiple candidates")
    return (
        row["task"], row["dataset_sha256"], row["samples"], row["candidates_per_sample"],
        row["model"].casefold(), row["revision"],
    )


def submissions(directory, allowed):
    seen = set()
    names = set()
    for path in sorted(directory.iterdir()):
        if path.name == "README.md":
            continue
        try:
            if not re.fullmatch(r"[a-z0-9][a-z0-9._-]*\.json", path.name):
                raise ValueError("Use a lowercase .json filename")
            name = path.stem.replace(".", "")
            if name in names:
                raise ValueError("Filename conflicts after Pages removes dots")
            names.add(name)
            row = read(path)
            key = validate_submission(row, allowed)
            if row["model"] == "example/model" or urlsplit(row["source"]).hostname == "example.org":
                raise ValueError("Replace template values with the actual model and public evidence")
            if key in seen:
                raise ValueError("Duplicate model revision in the same comparison group")
            seen.add(key)
            yield row
        except (ValueError, OverflowError, RecursionError) as error:
            raise ValueError(f"{path.name}: {error}") from error


def load_data():
    paper = read(ROOT / "data/paper.json")
    archive = read(ROOT / "data/archive.json")
    allowed = set().union(*(row["metrics"] for row in paper))
    validate_submission(read(ROOT / "static/submission.json"), allowed)
    index = {(row["task"], row["model"]): row["metrics"] for row in paper}
    if len(index) != len(paper) or len(index) != 40 or len(allowed) != 34:
        raise ValueError("Unexpected paper snapshot dimensions")
    for (task, model), scores in index.items():
        if task not in TASKS or not model:
            raise ValueError("Invalid paper row")
        validate_scores(scores, allowed)
    for task, model, name, values in archive:
        if name not in index[task, model] or not name.startswith("Diversity("):
            raise ValueError("Invalid archived correction")
        validate_scores({name: values}, allowed)
    return {
        "paper": paper,
        "archive": archive,
        "submissions": list(submissions(ROOT / "submissions", allowed)),
    }


def build():
    data = load_data()
    payload = json.dumps(data, allow_nan=False, separators=(",", ":"))
    template = (ROOT / "index.html").read_text(encoding="utf-8")
    template = template.removeprefix("---\nlayout: null\n---\n")
    marker = "{% include results.json %}"
    if template.count(marker) != 1:
        raise ValueError("Missing or duplicate results placeholder")
    destination = ROOT / "dist"
    destination.mkdir(exist_ok=True)
    for asset in ASSETS:
        target = destination / "static" / asset
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(ROOT / "static" / asset, target)
    page = template.replace(marker, payload.replace("<", r"\u003c"))
    (destination / "index.html").write_text(page, encoding="utf-8")
    (destination / "results.json").write_text(payload + "\n", encoding="utf-8")
    print(f"Built {len(data['paper'])} paper rows and {len(data['submissions'])} submissions")


if __name__ == "__main__":
    try:
        build()
    except (OSError, ValueError) as error:
        sys.exit(f"Build failed: {error}")
