#!/usr/bin/env python3
"""Slice Google Flow theme sprite sheets into per-item WebP images.

THM-R09: each theme keeps the full sprite/main artwork and one item crop named
by the English term slug under public/img/themes/<id>/items/.
"""
from __future__ import annotations

import json
import re
import sys
import unicodedata
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
THEMES_DIR = ROOT / "public" / "img" / "themes"
STUDY_THEMES_TS = ROOT / "src" / "data" / "studyThemes.ts"
MAX_ITEM_DIMENSION = 320
WEBP_QUALITY = 86


def asset_slug(text: str) -> str:
    normalized = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    slug = re.sub(r"[^a-z0-9]+", "-", normalized.lower()).strip("-")
    if not slug:
        # THM-R09: todo termo precisa gerar um slug de asset estável.
        raise ValueError(f"Cannot build asset slug for {text!r}")
    return slug


def parse_theme_items() -> dict[str, list[str]]:
    source = STUDY_THEMES_TS.read_text(encoding="utf-8")
    starts = [match.start() for match in re.finditer(r"^  \{$", source, re.MULTILINE)]
    starts.append(len(source))
    themes: dict[str, list[str]] = {}
    for start, end in zip(starts, starts[1:]):
        block = source[start:end]
        theme_match = re.search(r"id: '([^']+)'", block)
        if not theme_match:
            continue
        theme_id = theme_match.group(1)
        items = [match.group(1) for match in re.finditer(r"\bitem\('([^']+)',\s*'([^']+)'", block)]
        if not items:
            # THM-R09: o fatiamento só é reproduzível quando todos os termos editoriais são lidos.
            raise ValueError(f"No items parsed for theme {theme_id}")
        themes[theme_id] = items
    if len(themes) != 11:
        # THM-R09: o conjunto canônico precisa cobrir os 11 temas editoriais.
        raise ValueError(f"Expected 11 themes in studyThemes.ts, got {len(themes)}")
    return themes


def contiguous_groups(values: np.ndarray) -> list[list[int]]:
    groups: list[list[int]] = []
    for raw_value in values:
        value = int(raw_value)
        if not groups or value > groups[-1][-1] + 1:
            groups.append([value])
        else:
            groups[-1].append(value)
    return groups


def peak_positions(counts: np.ndarray) -> list[int]:
    """Return center positions of strong rectangular-border peaks.

    The Flow sheets use light neutral-gray rectangle borders. Object details can
    create local noise, but real borders are consistently near the projection
    maximum; the 75% cutoff plus close-group merge removes that noise.
    """
    if counts.size == 0 or int(counts.max()) == 0:
        return []
    threshold = float(counts.max()) * 0.75
    groups = contiguous_groups(np.where(counts > threshold)[0])

    merged: list[list[int]] = []
    for group in groups:
        if merged and group[0] - merged[-1][-1] <= 8:
            merged[-1].extend(group)
        else:
            merged.append(group)

    positions: list[int] = []
    for group in merged:
        indexes = np.asarray(group, dtype=np.int64)
        weights = counts[indexes].astype(np.float64)
        positions.append(int(round(float(np.average(indexes, weights=weights)))))
    return positions


def detect_border_lines(image: Image.Image) -> tuple[list[int], list[int]]:
    pixels = np.asarray(image.convert("RGB"), dtype=np.int16)
    nonwhite = np.any(pixels < 245, axis=2)
    ys, xs = np.where(nonwhite)
    if xs.size == 0 or ys.size == 0:
        # THM-R09: sprite vazio não pode originar recortes de vocabulário.
        raise ValueError("Sprite appears blank")

    x0, x1 = int(xs.min()), int(xs.max()) + 1
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    content = pixels[y0:y1, x0:x1]
    channel_range = np.max(content, axis=2) - np.min(content, axis=2)
    neutral_gray = (
        (channel_range <= 10)
        & (content[:, :, 0] >= 130)
        & (content[:, :, 0] <= 245)
    )

    x_counts = neutral_gray.sum(axis=0)
    y_counts = neutral_gray.sum(axis=1)
    x_positions = [x0 + position for position in peak_positions(x_counts)]
    y_positions = [y0 + position for position in peak_positions(y_counts)]
    return x_positions, y_positions


def spans_from_lines(lines: list[int], cells: int, axis: str) -> list[tuple[int, int]]:
    if len(lines) == cells + 1:
        return [(lines[index], lines[index + 1]) for index in range(cells)]
    if len(lines) == cells * 2:
        return [(lines[index], lines[index + 1]) for index in range(0, len(lines), 2)]
    # THM-R09: a grade detectada precisa corresponder exatamente às células editoriais.
    raise ValueError(
        f"Unexpected {axis}-border count: got {len(lines)}, expected {cells + 1} contiguous "
        f"or {cells * 2} separated lines"
    )


def row_count_from_lines(y_lines: list[int]) -> int:
    if len(y_lines) == 2:
        return 1
    if len(y_lines) in (3, 4):
        return 2
    # THM-R09: os sprites gerados usam apenas uma ou duas linhas de células.
    raise ValueError(f"Unexpected horizontal border count {len(y_lines)}; cannot infer rows")


def resize_for_web(crop: Image.Image) -> Image.Image:
    resized = crop.copy()
    resized.thumbnail((MAX_ITEM_DIMENSION, MAX_ITEM_DIMENSION), Image.Resampling.LANCZOS)
    return resized


def trim_outer_whitespace(image: Image.Image, padding: int = 8) -> Image.Image:
    pixels = np.asarray(image.convert("RGB"), dtype=np.uint8)
    nonwhite = np.any(pixels < 248, axis=2)
    ys, xs = np.where(nonwhite)
    if xs.size == 0 or ys.size == 0:
        return image.copy()
    left = max(int(xs.min()) - padding, 0)
    top = max(int(ys.min()) - padding, 0)
    right = min(int(xs.max()) + padding + 1, image.width)
    bottom = min(int(ys.max()) + padding + 1, image.height)
    return image.crop((left, top, right, bottom)).convert("RGB")


def save_resized_webp(source: Path, output: Path, max_width: int) -> None:
    with Image.open(source) as image:
        trimmed = trim_outer_whitespace(image)
        if trimmed.width > max_width:
            height = round(trimmed.height * max_width / trimmed.width)
            trimmed = trimmed.resize((max_width, height), Image.Resampling.LANCZOS)
        trimmed.save(output, "WEBP", quality=84, method=6)


def slice_theme(theme_id: str, item_names: list[str]) -> dict[str, object]:
    theme_dir = THEMES_DIR / theme_id
    sprite_path = theme_dir / "sprite.jpg"
    main_path = theme_dir / "main.jpg"
    if not sprite_path.exists():
        # THM-R09: cada tema exige o sprite completo como fonte dos recortes.
        raise FileNotFoundError(f"Missing sprite sheet: {sprite_path}")
    if not main_path.exists():
        # THM-R09: cada tema exige a ilustração principal otimizável.
        raise FileNotFoundError(f"Missing main illustration: {main_path}")

    save_resized_webp(sprite_path, theme_dir / "sprite.webp", 2400)
    save_resized_webp(main_path, theme_dir / "main.webp", 1800)

    with Image.open(sprite_path) as sprite:
        x_lines, y_lines = detect_border_lines(sprite)
        rows = row_count_from_lines(y_lines)
        if len(item_names) % rows != 0:
            # THM-R09: a ordem editorial precisa preencher a grade sem células ambíguas.
            raise ValueError(f"{theme_id}: {len(item_names)} items do not divide into {rows} rows")
        columns = len(item_names) // rows
        x_spans = spans_from_lines(x_lines, columns, "vertical")
        y_spans = spans_from_lines(y_lines, rows, "horizontal")

        items_dir = theme_dir / "items"
        items_dir.mkdir(parents=True, exist_ok=True)
        manifest_items: list[dict[str, object]] = []
        for row, (top, bottom) in enumerate(y_spans):
            for column, (left, right) in enumerate(x_spans):
                item_index = row * columns + column
                if item_index >= len(item_names):
                    break
                item_name = item_names[item_index]
                slug = asset_slug(item_name)
                crop = sprite.crop((left, top, right + 1, bottom + 1)).convert("RGB")
                crop = resize_for_web(crop)
                output_name = f"{slug}.webp"
                crop.save(
                    items_dir / output_name,
                    "WEBP",
                    quality=WEBP_QUALITY,
                    method=6,
                )
                manifest_items.append(
                    {
                        "item": item_name,
                        "file": f"items/{output_name}",
                        "row": row,
                        "column": column,
                        "sourceBox": [left, top, right + 1, bottom + 1],
                        "outputSize": list(crop.size),
                    }
                )

    if len(manifest_items) != len(item_names):
        # THM-R09: cada termo editorial precisa terminar com exatamente um recorte.
        raise ValueError(f"{theme_id}: sliced {len(manifest_items)} of {len(item_names)} items")

    manifest: dict[str, object] = {
        "theme": theme_id,
        "source": "sprite.jpg",
        "main": "main.jpg",
        "rows": rows,
        "columns": columns,
        "itemCount": len(manifest_items),
        "items": manifest_items,
    }
    (theme_dir / "manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
    return manifest


def main() -> int:
    themes = parse_theme_items()
    total = 0
    for theme_id, item_names in themes.items():
        manifest = slice_theme(theme_id, item_names)
        total += int(manifest["itemCount"])
        print(
            f"{theme_id}: {manifest['itemCount']} items "
            f"({manifest['rows']}x{manifest['columns']})"
        )
    print(f"total: {total} item images")
    return 0


if __name__ == "__main__":
    sys.exit(main())
