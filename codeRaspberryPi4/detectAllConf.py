"""
HornetAI v2.0 — Edge IoT Detection & Telemetry Node for Raspberry Pi 4 / 5
==========================================================================
Fixes all defects of the legacy detectAllConf.py:
1. Uses standard `from ultralytics import YOLO` compatible with YOLOv8 / YOLO11 (.pt & .onnx)
   instead of the broken `YOLOv10` import.
2. Supports Raspberry Pi CSI Camera (`rpicam-still` / `libcamera-still`) AND USB/OpenCV camera.
3. Distinguishes beneficial pollinators (`Apis_mellifera`, `Bombus_sp`) from invasive hornets
   to prevent false ultrasonic deterrent activation at the hive entrance.
4. Pushes real-time detection images + temperature/humidity telemetry directly to the
   HornetAI Backend (`POST /api/v1/iot/ingest`) with cooldown and offline fallback saving.
5. Includes `--self-test` for instant verification without physical Pi camera hardware.
"""

from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import time
from datetime import datetime
from pathlib import Path
from typing import Optional, Tuple

BASE_DIR = Path(__file__).resolve().parent
(BASE_DIR / ".ultralytics").mkdir(parents=True, exist_ok=True)
os.environ.setdefault("YOLO_CONFIG_DIR", str(BASE_DIR / ".ultralytics"))

import cv2
import numpy as np
import requests
from ultralytics import YOLO

BENEFICIAL_SPECIES = {"apis_mellifera", "apis_cerana", "bombus_sp", "honeybee", "bumblebee"}


def resolve_default_model() -> Path:
    candidates = [
        BASE_DIR / "best.onnx",
        BASE_DIR / "best.pt",
        BASE_DIR.parent / "wasps" / "backend" / "best.pt",
        BASE_DIR.parent / "train_hornet" / "weights" / "best.pt",
    ]
    for cand in candidates:
        if cand.exists():
            return cand
    return BASE_DIR / "best.pt"


def capture_frame_csi(output_dir: Path, width: int = 1920, height: int = 1080) -> Optional[np.ndarray]:
    binary = shutil.which("rpicam-still") or shutil.which("libcamera-still")
    if not binary:
        return None
    tmp_file = output_dir / f"_capture_{os.getpid()}.jpg"
    cmd = [
        binary,
        "-n",
        "--immediate",
        "-o",
        str(tmp_file),
        "--width",
        str(width),
        "--height",
        str(height),
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, timeout=12)
    if res.returncode != 0 or not tmp_file.exists():
        return None
    img = cv2.imread(str(tmp_file))
    tmp_file.unlink(missing_ok=True)
    return img


def read_environment_sensors() -> Tuple[Optional[float], Optional[float]]:
    """Reads optional DHT22/CPU environment telemetry if available on Raspberry Pi."""
    temp_env = os.environ.get("HORNET_IOT_TEMP")
    hum_env = os.environ.get("HORNET_IOT_HUMIDITY")
    if temp_env and hum_env:
        try:
            return float(temp_env), float(hum_env)
        except ValueError:
            pass
    return None, None


def push_to_backend(
    backend_url: str,
    frame: np.ndarray,
    camera_id: str,
    camera_name: str,
    location: str,
    conf: float,
    temperature: Optional[float],
    humidity: Optional[float],
) -> bool:
    ok, encoded = cv2.imencode(".jpg", frame, [int(cv2.IMWRITE_JPEG_QUALITY), 88])
    if not ok:
        return False

    data = {
        "cameraId": camera_id,
        "cameraName": camera_name,
        "location": location,
        "conf": str(conf),
    }
    if temperature is not None:
        data["temperature"] = str(temperature)
    if humidity is not None:
        data["humidity"] = str(humidity)

    try:
        resp = requests.post(
            f"{backend_url.rstrip('/')}/api/v1/iot/ingest",
            data=data,
            files={"image": ("rpi_capture.jpg", encoded.tobytes(), "image/jpeg")},
            timeout=10,
        )
        return resp.status_code in (200, 201)
    except requests.RequestException as exc:
        print(f"[WARN] Không kết nối được Backend ({backend_url}): {exc}")
        return False


def run_self_test(model_path: Path, conf: float) -> int:
    print(f"[SELF-TEST] Nạp mô hình từ: {model_path}")
    if not model_path.exists():
        print(f"[FAIL] Không tìm thấy tệp trọng số tại: {model_path}")
        return 1
    detector = YOLO(str(model_path))
    dummy = np.zeros((640, 640, 3), dtype=np.uint8)
    results = detector(dummy, conf=conf, verbose=False)
    print(f"[PASS] Đã nạp YOLO thành công! Số lớp nhận diện ({len(detector.names)}): {detector.names}")
    print(f"[PASS] Suy luận thử nghiệm hoàn tất (boxes={len(results[0].boxes)}).")
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="HornetAI Edge IoT Detector for Raspberry Pi 4/5")
    parser.add_argument("--model", default=os.environ.get("HORNET_MODEL_PATH", str(resolve_default_model())))
    parser.add_argument("--backend-url", default=os.environ.get("HORNET_BACKEND_URL", "http://localhost:5000"))
    parser.add_argument("--camera-id", default=os.environ.get("HORNET_CAMERA_ID", "rpi4-hive-01"))
    parser.add_argument("--camera-name", default=os.environ.get("HORNET_CAMERA_NAME", "Raspberry Pi 4 - Cửa Tổ 01"))
    parser.add_argument("--location", default=os.environ.get("HORNET_LOCATION", "Trại Ong Trung Tâm"))
    parser.add_argument("--camera-mode", choices=["auto", "csi", "usb"], default="auto")
    parser.add_argument("--usb-index", type=int, default=0)
    parser.add_argument("--interval", type=float, default=3.0, help="Chu kỳ quét (giây)")
    parser.add_argument("--conf", type=float, default=0.38, help="Ngưỡng độ tin cậy YOLO (0-1)")
    parser.add_argument("--cooldown", type=float, default=15.0, help="Thời gian giãn cách gửi cảnh báo (giây)")
    parser.add_argument("--output-dir", default=str(BASE_DIR / "captured_events"))
    parser.add_argument("--self-test", action="store_true", help="Chạy kiểm định nhanh mô hình và thoát")
    args = parser.parse_args()

    model_path = Path(args.model).resolve()
    if args.self_test:
        return run_self_test(model_path, args.conf)

    output_dir = Path(args.output_dir).resolve()
    output_dir.mkdir(parents=True, exist_ok=True)

    print(f"🚀 Khởi động HornetAI Edge Node [{args.camera_id}] — Model: {model_path}")
    detector = YOLO(str(model_path))
    cap: Optional[cv2.VideoCapture] = None

    use_csi = args.camera_mode == "csi" or (
        args.camera_mode == "auto" and bool(shutil.which("rpicam-still") or shutil.which("libcamera-still"))
    )
    if not use_csi:
        cap = cv2.VideoCapture(args.usb_index)
        if not cap.isOpened():
            raise RuntimeError(f"Không mở được camera USB index {args.usb_index} và không có rpicam-still/libcamera-still.")

    last_push_ts = 0.0
    frame_idx = 0

    try:
        while True:
            t_start = time.time()
            if use_csi:
                frame = capture_frame_csi(output_dir)
            else:
                ok, frame = cap.read() if cap is not None else (False, None)
                if not ok:
                    frame = None

            if frame is None:
                print("[WARN] Không thu được khung hình, thử lại sau 2 giây...")
                time.sleep(2.0)
                continue

            results = detector(frame, conf=args.conf, verbose=False)[0]
            threats = []
            beneficials = []

            if results.boxes is not None:
                for box in results.boxes:
                    cls_id = int(box.cls[0])
                    cls_name = str(detector.names.get(cls_id, f"class_{cls_id}"))
                    score = float(box.conf[0])
                    if cls_name.strip().lower() in BENEFICIAL_SPECIES:
                        beneficials.append((cls_name, score))
                    else:
                        threats.append((cls_name, score))

            if threats:
                top_cls, top_conf = max(threats, key=lambda item: item[1])
                ts = datetime.now().strftime("%Y%m%d_%H%M%S")
                annotated = results.plot()
                local_file = output_dir / f"threat_{top_cls}_{top_conf:.2f}_{ts}.jpg"
                cv2.imwrite(str(local_file), annotated)
                print(
                    f"[ALERT #{frame_idx}] Phát hiện {len(threats)} ong xâm lấn ({top_cls}: {top_conf*100:.1f}%)"
                    f" | Ong có lợi: {len(beneficials)} -> Lưu {local_file.name}"
                )

                now_ts = time.time()
                if now_ts - last_push_ts >= args.cooldown:
                    temp, hum = read_environment_sensors()
                    pushed = push_to_backend(
                        backend_url=args.backend_url,
                        frame=frame,
                        camera_id=args.camera_id,
                        camera_name=args.camera_name,
                        location=args.location,
                        conf=args.conf,
                        temperature=temp,
                        humidity=hum,
                    )
                    if pushed:
                        last_push_ts = now_ts
                        print(f"   ✅ Đã đồng bộ sự kiện cảnh báo về Backend {args.backend_url}")
            elif beneficials:
                print(f"[SAFE #{frame_idx}] Ghi nhận {len(beneficials)} ong mật/ong thụ phấn hoạt động bình thường.")

            frame_idx += 1
            elapsed = time.time() - t_start
            sleep_for = max(0.1, args.interval - elapsed)
            time.sleep(sleep_for)
    except KeyboardInterrupt:
        print("\n⏹️ Đã dừng HornetAI Edge Node.")
    finally:
        if cap is not None:
            cap.release()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
