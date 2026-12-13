"""
HornetAI v2.5 — Master Balanced 7-Species Dataset Builder, Teacher Box Refiner & YOLO Trainer
=============================================================================================
1. Combines human-labeled YOLO bounding boxes from `hornet3000_extracted` (Vespa_velutina,
   Vespa_crabro, Vespula_sp + outdoor negative backgrounds) with diverse research-grade
   field photos from `inat_diverse_7species` across ALL 7 species:
     0: Vespa_velutina    (Asian Yellow-legged Hornet - CRITICAL)
     1: Vespa_crabro      (European Hornet - WARNING)
     2: Vespa_mandarinia  (Asian Giant Hornet / Vespa soror - CRITICAL)
     3: Vespa_tropica     (Vietnamese Greater/Lesser Banded Hornet - CRITICAL)
     4: Vespula_sp        (Common Wasp / Yellowjacket - INFO/WARNING)
     5: Apis_mellifera    (European & Asian Honeybee - SAFE / BENEFICIAL)
     6: Bombus_sp         (Bumblebee Pollinator - SAFE / BENEFICIAL)
2. Refines single-specimen iNaturalist bounding boxes using the 100-epoch pre-trained
   `train_hornet/weights/best.pt` as a class-agnostic insect box-regression Teacher
   (keeping entomologist-verified species classId 0..6!).
3. Enforces strict class balance + hard-negative background samples + SHA-1 deduplication
   so no class dominates and false alarms on empty hive wood/ceilings are eliminated.
4. Fine-tunes YOLOv8 initialized directly from `train_hornet/weights/best.pt` (transferring
   all 100-epoch insect backbone features), evaluates on the held-out TEST split, exports
   metrics, and deploys `best.pt` directly to `wasps/backend/best.pt` & `codeRaspberryPi4/`.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import random
import shutil
from collections import Counter, defaultdict
from pathlib import Path
from typing import Dict, List, Optional, Tuple

BASE_DIR = Path(__file__).resolve().parent
(BASE_DIR / ".ultralytics").mkdir(parents=True, exist_ok=True)
os.environ.setdefault("YOLO_CONFIG_DIR", str(BASE_DIR / ".ultralytics"))

import cv2
import torch
import yaml
from ultralytics import YOLO
from ultralytics.utils.git import GitRepo

# Chặn Ultralytics đọc nhầm ~/.git/HEAD bên ngoài thư mục dự án khi lưu best.pt
GitRepo.is_repo = property(lambda self: False)
GitRepo.branch = property(lambda self: None)
GitRepo.commit = property(lambda self: None)
GitRepo.origin = property(lambda self: None)

torch.set_num_threads(max(4, os.cpu_count() or 8))

CANONICAL_NAMES = {
    0: "Vespa_velutina",
    1: "Vespa_crabro",
    2: "Vespa_mandarinia",
    3: "Vespa_tropica",
    4: "Vespula_sp",
    5: "Apis_mellifera",
    6: "Bombus_sp",
}

# hornet3000 original IDs: 0=Vespa_crabro, 1=Vespa_velutina, 2=Vespula_sp
HORNET3000_TO_CANONICAL = {
    0: 1,  # Vespa_crabro -> 1
    1: 0,  # Vespa_velutina -> 0
    2: 4,  # Vespula_sp -> 4
}


def sha1_file(path: Path) -> str:
    h = hashlib.sha1()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def collect_hornet3000_samples(
    extracted_dir: Path,
) -> Tuple[Dict[int, List[Tuple[Path, List[str]]]], List[Path]]:
    """Collects human-annotated boxes (remapped to canonical 0..6) and real background negatives."""
    by_class: Dict[int, List[Tuple[Path, List[str]]]] = defaultdict(list)
    negatives: List[Path] = []

    for img_path in sorted(extracted_dir.rglob("*.jpg")):
        parts = list(img_path.parts)
        if "images" not in parts:
            continue
        idx = len(parts) - 1 - parts[::-1].index("images")
        lbl_path = Path(*parts[:idx], "labels", *parts[idx + 1 :]).with_suffix(".txt")
        if not lbl_path.exists():
            negatives.append(img_path)
            continue

        raw_lines = [ln.strip() for ln in lbl_path.read_text(encoding="utf-8", errors="ignore").splitlines() if ln.strip()]
        if not raw_lines:
            negatives.append(img_path)
            continue

        remapped_lines: List[str] = []
        cls_votes: List[int] = []
        for ln in raw_lines:
            toks = ln.split()
            if len(toks) < 5:
                continue
            old_cid = int(float(toks[0]))
            if old_cid not in HORNET3000_TO_CANONICAL:
                continue
            new_cid = HORNET3000_TO_CANONICAL[old_cid]
            coords = [max(0.0, min(1.0, float(v))) for v in toks[1:5]]
            if coords[2] <= 0.005 or coords[3] <= 0.005:
                continue
            remapped_lines.append(f"{new_cid} {coords[0]:.6f} {coords[1]:.6f} {coords[2]:.6f} {coords[3]:.6f}")
            cls_votes.append(new_cid)

        if remapped_lines:
            primary_cid = Counter(cls_votes).most_common(1)[0][0]
            by_class[primary_cid].append((img_path, remapped_lines))
        else:
            negatives.append(img_path)

    return by_class, negatives


def collect_and_refine_inat_samples(
    inat_dir: Path,
    teacher_weights: Path,
) -> Tuple[Dict[int, List[Tuple[Path, List[str]]]], List[Path]]:
    """
    Loads diverse iNaturalist 7-species images and refines bounding boxes with the
    100-epoch teacher detector (`train_hornet/weights/best.pt`) whenever the teacher
    confidently localizes the insect morphology, keeping the entomologist ground-truth classId!
    """
    by_class: Dict[int, List[Tuple[Path, List[str]]]] = defaultdict(list)
    negatives: List[Path] = []
    img_dir = inat_dir / "train" / "images"
    lbl_dir = inat_dir / "train" / "labels"
    if not img_dir.exists():
        return by_class, negatives

    teacher = YOLO(str(teacher_weights)) if teacher_weights.exists() else None
    refined_count = 0

    all_imgs = sorted(img_dir.glob("*.jpg"))
    # Batch teacher inference for speed on CPU
    batch_size = 32
    for start in range(0, len(all_imgs), batch_size):
        chunk = all_imgs[start : start + batch_size]
        teacher_preds = (
            teacher([str(p) for p in chunk], conf=0.16, iou=0.5, verbose=False)
            if teacher is not None
            else [None] * len(chunk)
        )

        for img_path, pred in zip(chunk, teacher_preds):
            lbl_path = lbl_dir / f"{img_path.stem}.txt"
            if not lbl_path.exists():
                continue
            txt = lbl_path.read_text(encoding="utf-8").strip()
            if not txt:
                negatives.append(img_path)
                continue

            toks = txt.splitlines()[0].split()
            true_cid = int(float(toks[0]))
            fallback_line = f"{true_cid} {' '.join(toks[1:5])}"

            chosen_lines: List[str] = []
            if pred is not None and pred.boxes is not None and len(pred.boxes) > 0:
                # Use teacher's tight insect box localization(s) paired with ground-truth species ID!
                # Keep top boxes up to 3 specimens if confidence >= 0.22, or top-1 box >= 0.16
                boxes_xywhn = pred.boxes.xywhn.tolist()
                confs = pred.boxes.conf.tolist()
                paired = sorted(zip(confs, boxes_xywhn), key=lambda x: x[0], reverse=True)
                for idx_b, (sc, (cx, cy, bw, bh)) in enumerate(paired[:3]):
                    if (idx_b == 0 and sc >= 0.16) or (sc >= 0.28):
                        if 0.01 < bw <= 0.98 and 0.01 < bh <= 0.98:
                            chosen_lines.append(f"{true_cid} {cx:.6f} {cy:.6f} {bw:.6f} {bh:.6f}")
                if chosen_lines:
                    refined_count += 1

            if not chosen_lines:
                # Chỉ giữ nhãn saliency fallback nếu diện tích hộp bao gọn sát côn trùng (<= 62% khung hình)
                fb_w, fb_h = float(toks[3]), float(toks[4])
                if fb_w * fb_h <= 0.62:
                    chosen_lines = [fallback_line]

            if chosen_lines:
                by_class[true_cid].append((img_path, chosen_lines))

    print(f"✨ Teacher Box Refiner: Đã tinh chỉnh chính xác hộp bao cho {refined_count} ảnh thực địa iNaturalist.")
    return by_class, negatives


def mine_hard_negatives_from_ceiling_video(uploads_dir: Path, out_neg_dir: Path) -> List[Path]:
    """Extracts 12 diverse frames from indoor ceiling video test_hornet_result.mp4 as hard negatives."""
    vid = uploads_dir / "test_hornet_result.mp4"
    mined: List[Path] = []
    if not vid.exists():
        return mined
    out_neg_dir.mkdir(parents=True, exist_ok=True)
    cap = cv2.VideoCapture(str(vid))
    total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 180
    for idx, fno in enumerate(range(5, total, max(12, total // 12))):
        cap.set(cv2.CAP_PROP_POS_FRAMES, fno)
        ok, frame = cap.read()
        if ok and frame is not None:
            p = out_neg_dir / f"hardneg_indoor_{idx:02d}.jpg"
            cv2.imwrite(str(p), frame, [int(cv2.IMWRITE_JPEG_QUALITY), 90])
            mined.append(p)
    cap.release()
    return mined


def build_balanced_master_dataset(
    hornet3000_dir: Path,
    inat_dir: Path,
    teacher_weights: Path,
    output_dir: Path,
    max_per_class: int = 280,
    max_negatives: int = 160,
    seed: int = 42,
) -> Tuple[Path, dict]:
    rng = random.Random(seed)
    h3_by_cls, h3_negs = collect_hornet3000_samples(hornet3000_dir)
    in_by_cls, in_negs = collect_and_refine_inat_samples(inat_dir, teacher_weights)

    repo_root = BASE_DIR.parent
    indoor_negs = mine_hard_negatives_from_ceiling_video(
        repo_root / "wasps" / "backend" / "uploads",
        BASE_DIR / "raw_datasets" / "mined_hard_negatives",
    )

    seen_sha1 = set()
    final_by_cls: Dict[int, List[Tuple[Path, List[str]]]] = defaultdict(list)

    for cid in sorted(CANONICAL_NAMES.keys()):
        # Combine human-annotated hornet3000 + diverse field iNaturalist samples
        # Prioritize keeping diverse iNaturalist field angles + top human-labeled hornet3000 boxes!
        inat_pool = list(in_by_cls.get(cid, []))
        h3_pool = list(h3_by_cls.get(cid, []))
        rng.shuffle(inat_pool)
        rng.shuffle(h3_pool)

        if h3_pool and inat_pool:
            # Blend 65% human-labeled hornet3000 + 35% diverse iNaturalist field environments
            n_in = min(len(inat_pool), max(85, int(max_per_class * 0.35)))
            n_h3 = max(0, max_per_class - n_in)
            combined = inat_pool[:n_in] + h3_pool[:n_h3]
        else:
            combined = (inat_pool + h3_pool)[:max_per_class]

        for img_p, lines in combined:
            digest = sha1_file(img_p)
            if digest in seen_sha1:
                continue
            seen_sha1.add(digest)
            final_by_cls[cid].append((img_p, lines))

    # Balanced Hard Negatives (outdoor hive backgrounds + foliage + indoor ceiling hard negatives)
    rng.shuffle(h3_negs)
    rng.shuffle(in_negs)
    neg_pool = indoor_negs + in_negs + h3_negs[: max(0, max_negatives - len(indoor_negs) - len(in_negs))]
    dedup_negs: List[Path] = []
    for np_img in neg_pool[:max_negatives]:
        digest = sha1_file(np_img)
        if digest not in seen_sha1:
            seen_sha1.add(digest)
            dedup_negs.append(np_img)

    if output_dir.exists():
        shutil.rmtree(output_dir)

    splits: Dict[str, List[Tuple[Path, List[str], str]]] = {"train": [], "val": [], "test": []}

    for cid, items in final_by_cls.items():
        rng.shuffle(items)
        n = len(items)
        n_test = max(8, int(round(n * 0.09)))
        n_val = max(12, int(round(n * 0.12)))
        tag = CANONICAL_NAMES[cid]
        for p, lns in items[:n_test]:
            splits["test"].append((p, lns, tag))
        for p, lns in items[n_test : n_test + n_val]:
            splits["val"].append((p, lns, tag))
        for p, lns in items[n_test + n_val :]:
            splits["train"].append((p, lns, tag))

    # Distribute hard negatives across train/val/test
    rng.shuffle(dedup_negs)
    n_neg = len(dedup_negs)
    nt_neg = max(4, int(n_neg * 0.08))
    nv_neg = max(8, int(n_neg * 0.12))
    for p in dedup_negs[:nt_neg]:
        splits["test"].append((p, [], "neg"))
    for p in dedup_negs[nt_neg : nt_neg + nv_neg]:
        splits["val"].append((p, [], "neg"))
    for p in dedup_negs[nt_neg + nv_neg :]:
        splits["train"].append((p, [], "neg"))

    split_class_counts: Dict[str, Counter] = {"train": Counter(), "val": Counter(), "test": Counter()}
    for split_name, entries in splits.items():
        img_out = output_dir / split_name / "images"
        lbl_out = output_dir / split_name / "labels"
        img_out.mkdir(parents=True, exist_ok=True)
        lbl_out.mkdir(parents=True, exist_ok=True)

        for idx, (src_img, lines, tag) in enumerate(entries):
            fname = f"{tag}_{idx:04d}"
            shutil.copy2(src_img, img_out / f"{fname}.jpg")
            (lbl_out / f"{fname}.txt").write_text("\n".join(lines) + ("\n" if lines else ""), encoding="utf-8")
            if lines:
                for ln in lines:
                    cid_i = int(ln.split()[0])
                    split_class_counts[split_name][CANONICAL_NAMES[cid_i]] += 1
            else:
                split_class_counts[split_name]["Hard_Negative"] += 1

    yaml_path = output_dir / "hornet_master_7species.yaml"
    yaml_data = {
        "path": str(output_dir.resolve()),
        "train": "train/images",
        "val": "val/images",
        "test": "test/images",
        "nc": len(CANONICAL_NAMES),
        "names": CANONICAL_NAMES,
    }
    yaml_path.write_text(yaml.safe_dump(yaml_data, sort_keys=False), encoding="utf-8")

    audit = {
        "total_images": sum(len(v) for v in splits.values()),
        "splits": {k: len(v) for k, v in splits.items()},
        "class_distribution": {k: dict(v) for k, v in split_class_counts.items()},
        "yaml_path": str(yaml_path),
    }
    (output_dir / "master_dataset_audit.json").write_text(json.dumps(audit, indent=2, ensure_ascii=False), encoding="utf-8")
    return yaml_path, audit


def train_and_deploy(
    yaml_path: Path,
    pretrained_backbone: Path,
    epochs: int = 12,
    imgsz: int = 480,
    batch: int = 16,
    freeze_layers: int = 6,
    lr0: float = 0.0009,
    mosaic: float = 0.35,
) -> dict:
    print(f"🚀 Bắt đầu huấn luyện Transfer-Learning 7 loài (freeze={freeze_layers}) từ: {pretrained_backbone}")
    model = YOLO(str(pretrained_backbone))

    results = model.train(
        data=str(yaml_path),
        epochs=epochs,
        imgsz=imgsz,
        batch=batch,
        freeze=freeze_layers,
        optimizer="AdamW",
        lr0=lr0,
        lrf=0.05,
        cos_lr=True,
        warmup_epochs=1.0,
        close_mosaic=max(3, epochs // 2),
        patience=8,
        workers=0,
        amp=False,
        cache=False,
        save=True,
        save_period=5,
        plots=True,
        project=str(BASE_DIR / "runs_v2"),
        name="hornet_7species_stage2",
        exist_ok=True,
        hsv_h=0.015,
        hsv_s=0.6,
        hsv_v=0.35,
        degrees=6.0,
        translate=0.08,
        scale=0.35,
        fliplr=0.5,
        mosaic=mosaic,
        mixup=0.0,
    )

    run_dir = Path(results.save_dir)
    best_pt = run_dir / "weights" / "best.pt"
    trained = YOLO(str(best_pt))

    print("🔍 Kiểm định độc lập trên tập TEST...")
    test_metrics = trained.val(
        data=str(yaml_path),
        split="test",
        imgsz=imgsz,
        workers=0,
        project=str(BASE_DIR / "runs_v2"),
        name="hornet_7species_test_eval",
        exist_ok=True,
    )

    per_class = {}
    for i, cls_idx in enumerate(test_metrics.box.ap_class_index):
        cname = CANONICAL_NAMES.get(int(cls_idx), str(cls_idx))
        per_class[cname] = {
            "precision": round(float(test_metrics.box.p[i]), 4),
            "recall": round(float(test_metrics.box.r[i]), 4),
            "mAP50": round(float(test_metrics.box.ap50[i]), 4),
            "mAP50_95": round(float(test_metrics.box.ap[i]), 4),
        }

    summary = {
        "version": "2.5.0-7species",
        "backbone_init": str(pretrained_backbone),
        "epochs_trained": epochs,
        "imgsz": imgsz,
        "num_classes": len(trained.names),
        "classes": trained.names,
        "mAP50": round(float(test_metrics.box.map50), 4),
        "mAP50_95": round(float(test_metrics.box.map), 4),
        "precision": round(float(test_metrics.box.mp), 4),
        "recall": round(float(test_metrics.box.mr), 4),
        "per_class_test_metrics": per_class,
    }
    (run_dir / "test_metrics_7species.json").write_text(
        json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    # Deploy directly into Backend & Raspberry Pi Edge Node!
    repo_root = BASE_DIR.parent
    backend_dir = repo_root / "wasps" / "backend"
    pi_dir = repo_root / "codeRaspberryPi4"

    if (backend_dir / "best.pt").exists():
        shutil.copy2(backend_dir / "best.pt", backend_dir / "best_3class_legacy.pt")
    shutil.copy2(best_pt, backend_dir / "best.pt")
    shutil.copy2(BASE_DIR / "species_catalog.json", backend_dir / "species_catalog.json")
    (backend_dir / "model_metrics.json").write_text(
        json.dumps(summary, indent=2, ensure_ascii=False), encoding="utf-8"
    )

    shutil.copy2(best_pt, pi_dir / "best.pt")
    shutil.copy2(BASE_DIR / "species_catalog.json", pi_dir / "species_catalog.json")

    print("✅ ĐÃ TRIỂN KHAI TRỌNG SỐ 7 LOÀI MỚI VÀO BACKEND:", backend_dir / "best.pt")
    print(json.dumps(summary, indent=2, ensure_ascii=False))
    return summary


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--max-per-class", type=int, default=260)
    ap.add_argument("--epochs", type=int, default=10)
    ap.add_argument("--imgsz", type=int, default=480)
    ap.add_argument("--batch", type=int, default=16)
    ap.add_argument("--freeze", type=int, default=6)
    ap.add_argument("--lr0", type=float, default=0.0009)
    ap.add_argument("--weights", default=str(BASE_DIR / "weights" / "best.pt"))
    ap.add_argument("--build-only", action="store_true")
    ap.add_argument("--skip-build", action="store_true")
    args = ap.parse_args()

    out_ds = BASE_DIR / "master_7species_dataset"
    yaml_file = out_ds / "hornet_master_7species.yaml"

    if not args.skip_build or not yaml_file.exists():
        yaml_file, audit_info = build_balanced_master_dataset(
            hornet3000_dir=BASE_DIR / "raw_datasets" / "hornet3000_extracted",
            inat_dir=BASE_DIR / "raw_datasets" / "inat_diverse_7species",
            teacher_weights=BASE_DIR / "weights" / "best.pt",
            output_dir=out_ds,
            max_per_class=args.max_per_class,
        )
        print("📊 Đã hợp nhất bộ dữ liệu đa dạng 7 loài:", json.dumps(audit_info, indent=2, ensure_ascii=False))

    if not args.build_only:
        train_and_deploy(
            yaml_path=yaml_file,
            pretrained_backbone=Path(args.weights),
            epochs=args.epochs,
            imgsz=args.imgsz,
            batch=args.batch,
            freeze_layers=args.freeze,
            lr0=args.lr0,
        )
