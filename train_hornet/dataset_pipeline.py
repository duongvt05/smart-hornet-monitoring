"""
HornetAI Unified Multi-Dataset Ingestion, Label Remapping & Deduplication Pipeline
==================================================================================
Solves the critical multi-dataset bugs in the original hornet_train.ipynb:
1. Unifies arbitrary class IDs/names across multiple Kaggle, Roboflow, COCO, or
   folder-structured datasets into a canonical 7-species taxonomy (species_catalog.json).
2. Deduplicates images by SHA-1 content hash BEFORE splitting so the same image
   never leaks across train/val/test splits.
3. Validates every image with Pillow and every bounding box coordinate in [0.0, 1.0].
4. Generates stratified train/val/test splits, hornet_multi.yaml, dataset_audit_report.json,
   and species_manifest.json ready for Flask Backend & Raspberry Pi deployment.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import random
import shutil
from collections import Counter, defaultdict
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import yaml
from PIL import Image

IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}


def load_species_catalog(catalog_path: Path) -> Tuple[List[dict], Dict[str, int]]:
    data = json.loads(catalog_path.read_text(encoding="utf-8"))
    species_list = sorted(data["species"], key=lambda s: int(s["classId"]))
    alias_map: Dict[str, int] = {}
    for sp in species_list:
        cid = int(sp["classId"])
        alias_map[sp["key"].strip().lower()] = cid
        alias_map[sp["scientificName"].strip().lower()] = cid
        for al in sp.get("aliases", []):
            alias_map[al.strip().lower()] = cid
    return species_list, alias_map


def resolve_class_name(raw_name: str, alias_map: Dict[str, int]) -> Optional[int]:
    norm = raw_name.strip().lower().replace("-", "_").replace(".", "")
    if norm in alias_map:
        return alias_map[norm]
    norm_space = norm.replace("_", " ")
    if norm_space in alias_map:
        return alias_map[norm_space]
    for alias, cid in alias_map.items():
        if alias in norm or alias in norm_space:
            return cid
    return None


def compute_sha1(path: Path) -> str:
    h = hashlib.sha1()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def verify_image(path: Path) -> Optional[Tuple[int, int]]:
    try:
        with Image.open(path) as im:
            im.verify()
        with Image.open(path) as im2:
            return im2.size
    except Exception:
        return None


def clamp_box(cx: float, cy: float, w: float, h: float) -> Optional[Tuple[float, float, float, float]]:
    if w <= 0.001 or h <= 0.001:
        return None
    x1 = max(0.0, min(1.0, cx - w / 2.0))
    y1 = max(0.0, min(1.0, cy - h / 2.0))
    x2 = max(0.0, min(1.0, cx + w / 2.0))
    y2 = max(0.0, min(1.0, cy + h / 2.0))
    nw = x2 - x1
    nh = y2 - y1
    if nw <= 0.002 or nh <= 0.002:
        return None
    return ((x1 + x2) / 2.0, (y1 + y2) / 2.0, nw, nh)


class SampleRecord:
    def __init__(
        self,
        image_path: Path,
        sha1: str,
        boxes: List[Tuple[int, float, float, float, float]],
        source_dataset: str,
    ):
        self.image_path = image_path
        self.sha1 = sha1
        self.boxes = boxes
        self.source_dataset = source_dataset

    @property
    def primary_class(self) -> int:
        if not self.boxes:
            return -1
        counts = Counter(b[0] for b in self.boxes)
        return counts.most_common(1)[0][0]


def discover_yolo_dataset(
    root: Path,
    alias_map: Dict[str, int],
    explicit_map: Optional[Dict[int, int]] = None,
) -> Tuple[List[Tuple[Path, List[Tuple[int, float, float, float, float]]]], dict]:
    """Ingests a YOLO dataset (supports nested subfolders like hornet3000 data/train/images/<Class>/*.jpg)."""
    stats = {"corrupt_images": 0, "invalid_boxes": 0, "unmapped_labels": 0, "valid_images": 0}
    local_id_to_canonical: Dict[int, int] = dict(explicit_map or {})

    # Locate data.yaml / config.yaml if present
    yaml_candidates = list(root.rglob("*.yaml")) + list(root.rglob("*.yml"))
    for yc in yaml_candidates:
        try:
            ydata = yaml.safe_load(yc.read_text(encoding="utf-8")) or {}
            names = ydata.get("names")
            if isinstance(names, dict):
                for k, v in names.items():
                    cid = resolve_class_name(str(v), alias_map)
                    if cid is not None:
                        local_id_to_canonical[int(k)] = cid
            elif isinstance(names, list):
                for idx, v in enumerate(names):
                    cid = resolve_class_name(str(v), alias_map)
                    if cid is not None:
                        local_id_to_canonical[idx] = cid
            if local_id_to_canonical:
                break
        except Exception:
            continue

    discovered: List[Tuple[Path, List[Tuple[int, float, float, float, float]]]] = []

    for img_path in root.rglob("*"):
        if not img_path.is_file() or img_path.suffix.lower() not in IMAGE_EXTENSIONS:
            continue
        # Skip training plot artifacts
        if img_path.name.startswith(("train_batch", "val_batch", "confusion_matrix", "Box", "results", "labels")):
            continue

        dims = verify_image(img_path)
        if dims is None:
            stats["corrupt_images"] += 1
            continue

        # Locate matching .txt label (replace /images/ with /labels/ or sibling .txt)
        parts = list(img_path.parts)
        label_path: Optional[Path] = None
        if "images" in parts:
            idx = len(parts) - 1 - parts[::-1].index("images")
            lbl_parts = parts[:idx] + ["labels"] + parts[idx + 1 :]
            cand = Path(*lbl_parts).with_suffix(".txt")
            if cand.exists():
                label_path = cand
        if label_path is None:
            cand2 = img_path.with_suffix(".txt")
            if cand2.exists() and cand2.name != "classes.txt":
                label_path = cand2

        boxes: List[Tuple[int, float, float, float, float]] = []
        if label_path and label_path.exists():
            for line in label_path.read_text(encoding="utf-8", errors="ignore").splitlines():
                tokens = line.strip().split()
                if len(tokens) < 5:
                    continue
                try:
                    raw_cls = int(float(tokens[0]))
                    vals = [float(x) for x in tokens[1:5]]
                except ValueError:
                    stats["invalid_boxes"] += 1
                    continue

                target_cls = local_id_to_canonical.get(raw_cls)
                if target_cls is None:
                    # Fallback: infer from parent folder name if structured by species folder
                    target_cls = resolve_class_name(img_path.parent.name, alias_map)
                if target_cls is None:
                    stats["unmapped_labels"] += 1
                    continue

                # Handle polygon segmentation labels if > 5 tokens by bounding envelope
                if len(tokens) > 5 and len(tokens) % 2 == 1:
                    coords = [float(x) for x in tokens[1:]]
                    xs = coords[0::2]
                    ys = coords[1::2]
                    cx = (min(xs) + max(xs)) / 2.0
                    cy = (min(ys) + max(ys)) / 2.0
                    bw = max(xs) - min(xs)
                    bh = max(ys) - min(ys)
                else:
                    cx, cy, bw, bh = vals

                clamped = clamp_box(cx, cy, bw, bh)
                if clamped is None:
                    stats["invalid_boxes"] += 1
                    continue
                boxes.append((target_cls, *clamped))
        else:
            # Check if image lives inside a folder named after a known species (classification dataset fallback)
            folder_cls = resolve_class_name(img_path.parent.name, alias_map)
            if folder_cls is not None and "images" not in parts:
                # Centered conservative box for cropped specimen classification images
                boxes.append((folder_cls, 0.5, 0.5, 0.82, 0.82))

        # Keep valid labeled samples (or intentional negative backgrounds inside YOLO /images/ folders)
        if boxes or ("images" in parts):
            discovered.append((img_path, boxes))
            stats["valid_images"] += 1

    return discovered, stats


def discover_coco_dataset(
    root: Path,
    alias_map: Dict[str, int],
) -> Tuple[List[Tuple[Path, List[Tuple[int, float, float, float, float]]]], dict]:
    """Ingests COCO JSON datasets (e.g. Roboflow COCO exports)."""
    stats = {"corrupt_images": 0, "invalid_boxes": 0, "unmapped_labels": 0, "valid_images": 0}
    discovered: List[Tuple[Path, List[Tuple[int, float, float, float, float]]]] = []

    for coco_file in root.rglob("*annotations*.json"):
        try:
            cdata = json.loads(coco_file.read_text(encoding="utf-8"))
        except Exception:
            continue
        cat_map: Dict[int, Optional[int]] = {}
        for cat in cdata.get("categories", []):
            cat_map[int(cat["id"])] = resolve_class_name(str(cat["name"]), alias_map)

        anns_by_img: Dict[int, List[dict]] = defaultdict(list)
        for ann in cdata.get("annotations", []):
            anns_by_img[int(ann["image_id"])].append(ann)

        for img_info in cdata.get("images", []):
            img_path = coco_file.parent / img_info["file_name"]
            if not img_path.exists():
                continue
            dims = verify_image(img_path)
            if dims is None:
                stats["corrupt_images"] += 1
                continue
            iw, ih = dims
            boxes: List[Tuple[int, float, float, float, float]] = []
            for ann in anns_by_img.get(int(img_info["id"]), []):
                cid = cat_map.get(int(ann["category_id"]))
                if cid is None:
                    stats["unmapped_labels"] += 1
                    continue
                bx, by, bw, bh = [float(v) for v in ann["bbox"]]
                clamped = clamp_box((bx + bw / 2.0) / iw, (by + bh / 2.0) / ih, bw / iw, bh / ih)
                if clamped is None:
                    stats["invalid_boxes"] += 1
                    continue
                boxes.append((cid, *clamped))
            if boxes:
                discovered.append((img_path, boxes))
                stats["valid_images"] += 1

    return discovered, stats


def build_merged_dataset(
    dataset_dirs: List[Path],
    output_dir: Path,
    catalog_path: Path,
    val_ratio: float = 0.12,
    test_ratio: float = 0.08,
    seed: int = 42,
) -> dict:
    species_list, alias_map = load_species_catalog(catalog_path)
    records_by_sha1: Dict[str, SampleRecord] = {}
    duplicate_count = 0
    source_summaries = {}

    for ddir in dataset_dirs:
        if not ddir.exists():
            continue
        coco_files = list(ddir.rglob("*annotations*.json"))
        if coco_files:
            items, st = discover_coco_dataset(ddir, alias_map)
        else:
            items, st = discover_yolo_dataset(ddir, alias_map)
        source_summaries[ddir.name] = st

        for img_path, boxes in items:
            sha1 = compute_sha1(img_path)
            if sha1 in records_by_sha1:
                duplicate_count += 1
                # Keep the record with more annotated bounding boxes
                if len(boxes) > len(records_by_sha1[sha1].boxes):
                    records_by_sha1[sha1] = SampleRecord(img_path, sha1, boxes, ddir.name)
            else:
                records_by_sha1[sha1] = SampleRecord(img_path, sha1, boxes, ddir.name)

    # Stratified split by primary_class
    rng = random.Random(seed)
    grouped: Dict[int, List[SampleRecord]] = defaultdict(list)
    for rec in records_by_sha1.values():
        grouped[rec.primary_class].append(rec)

    splits: Dict[str, List[SampleRecord]] = {"train": [], "val": [], "test": []}
    for cls_id, group in grouped.items():
        rng.shuffle(group)
        n = len(group)
        n_test = max(1, int(round(n * test_ratio))) if n >= 10 else 0
        n_val = max(1, int(round(n * val_ratio))) if n >= 5 else 0
        splits["test"].extend(group[:n_test])
        splits["val"].extend(group[n_test : n_test + n_val])
        splits["train"].extend(group[n_test + n_val :])

    if output_dir.exists():
        shutil.rmtree(output_dir)

    class_box_counts: Dict[str, Counter] = {
        "train": Counter(),
        "val": Counter(),
        "test": Counter(),
    }

    for split_name, split_records in splits.items():
        img_out_dir = output_dir / split_name / "images"
        lbl_out_dir = output_dir / split_name / "labels"
        img_out_dir.mkdir(parents=True, exist_ok=True)
        lbl_out_dir.mkdir(parents=True, exist_ok=True)

        for idx, rec in enumerate(split_records):
            stem = f"{rec.source_dataset}_{rec.sha1[:12]}"
            dst_img = img_out_dir / f"{stem}{rec.image_path.suffix.lower()}"
            dst_lbl = lbl_out_dir / f"{stem}.txt"
            shutil.copy2(rec.image_path, dst_img)

            lines = []
            for cid, cx, cy, bw, bh in rec.boxes:
                lines.append(f"{cid} {cx:.6f} {cy:.6f} {bw:.6f} {bh:.6f}")
                class_box_counts[split_name][cid] += 1
            dst_lbl.write_text("\n".join(lines), encoding="utf-8")

    # Emit YOLO hornet_multi.yaml
    names_dict = {int(sp["classId"]): sp["key"] for sp in species_list}
    yolo_yaml = {
        "path": str(output_dir.resolve()),
        "train": "train/images",
        "val": "val/images",
        "test": "test/images",
        "nc": len(species_list),
        "names": names_dict,
    }
    yaml_path = output_dir / "hornet_multi.yaml"
    yaml_path.write_text(yaml.safe_dump(yolo_yaml, sort_keys=False, allow_unicode=True), encoding="utf-8")

    # Emit species_manifest.json for direct Backend / Frontend sync
    manifest_path = output_dir / "species_manifest.json"
    shutil.copy2(catalog_path, manifest_path)

    report = {
        "total_unique_images": len(records_by_sha1),
        "duplicates_removed": duplicate_count,
        "splits": {k: len(v) for k, v in splits.items()},
        "box_distribution": {
            split_name: {names_dict.get(cid, str(cid)): cnt for cid, cnt in counter.items()}
            for split_name, counter in class_box_counts.items()
        },
        "sources": source_summaries,
        "yaml_path": str(yaml_path.resolve()),
        "manifest_path": str(manifest_path.resolve()),
    }
    (output_dir / "dataset_audit_report.json").write_text(
        json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8"
    )
    return report


def main() -> None:
    parser = argparse.ArgumentParser(description="Merge & remap multiple bee/hornet datasets for YOLO.")
    parser.add_argument(
        "--inputs",
        nargs="+",
        required=True,
        help="List of raw dataset directories to merge and remap.",
    )
    parser.add_argument(
        "--output",
        default="merged_hornet_dataset",
        help="Output directory for unified YOLO dataset.",
    )
    parser.add_argument(
        "--catalog",
        default=str(Path(__file__).with_name("species_catalog.json")),
        help="Path to species_catalog.json.",
    )
    args = parser.parse_args()

    report = build_merged_dataset(
        dataset_dirs=[Path(p) for p in args.inputs],
        output_dir=Path(args.output),
        catalog_path=Path(args.catalog),
    )
    print(json.dumps(report, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
