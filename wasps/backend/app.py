import os
from pathlib import Path

# Đảm bảo Ultralytics lưu cấu hình cục bộ, không gặp lỗi quyền truy cập AppData trên Windows/Server
BASE_DIR = Path(__file__).resolve().parent
(BASE_DIR / ".ultralytics").mkdir(parents=True, exist_ok=True)
os.environ.setdefault("YOLO_CONFIG_DIR", str(BASE_DIR / ".ultralytics"))

import base64
import csv
import json
import queue as qmod
import shutil
import socket
import threading
import time
import uuid
from collections import Counter
from datetime import datetime, timedelta
from typing import Dict, List, Optional, Tuple

import cv2
import numpy as np
import requests as req
from dotenv import load_dotenv
from flask import Flask, Response, jsonify, request, send_from_directory
from flask_cors import CORS
from flask_jwt_extended import (
    JWTManager,
    create_access_token,
    get_jwt,
    get_jwt_identity,
    jwt_required,
)
from sqlalchemy import inspect as sa_inspect, text as sa_text
from ultralytics import YOLO

from models import AutomationRule, Camera, DetectionEvent, Setting, User, bcrypt, db

# ─── LOAD ENV ─────────────────────────────────────────────────────────────────
load_dotenv(BASE_DIR / ".env")
load_dotenv(BASE_DIR.parent / ".env")

app = Flask(__name__)
CORS(app, resources={r"/*": {"origins": "*"}})

# ─── DATABASE CONFIG (MySQL Primary + Automatic SQLite Fallback) ─────────────
DB_USER = os.environ.get("DB_USER", "hornet_user")
DB_PASS = os.environ.get("DB_PASSWORD", "HornetAI@2024")
DB_HOST = os.environ.get("DB_HOST", "localhost")
DB_PORT = int(os.environ.get("DB_PORT", "3306"))
DB_NAME = os.environ.get("DB_NAME", "hornetai")


def _select_database_uri() -> Tuple[str, str]:
    explicit_url = os.environ.get("DATABASE_URL", "").strip()
    if explicit_url:
        return explicit_url, "custom"

    # Kiểm tra kết nối TCP nhanh tới MySQL để tránh treo/crash khi MySQL chưa bật
    try:
        with socket.create_connection((DB_HOST, DB_PORT), timeout=1.2):
            mysql_uri = f"mysql+pymysql://{DB_USER}:{DB_PASS}@{DB_HOST}:{DB_PORT}/{DB_NAME}"
            return mysql_uri, "mysql"
    except OSError:
        sqlite_path = BASE_DIR / "hornetai_local.db"
        return f"sqlite:///{sqlite_path.as_posix()}", "sqlite"


ACTIVE_DB_URI, ACTIVE_DB_ENGINE = _select_database_uri()
app.config["SQLALCHEMY_DATABASE_URI"] = ACTIVE_DB_URI
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False
app.config["JWT_SECRET_KEY"] = os.environ.get("JWT_SECRET_KEY", "hornet-ai-secret-key-v2")
app.config["JWT_ACCESS_TOKEN_EXPIRES"] = timedelta(hours=24)
app.config["MAX_CONTENT_LENGTH"] = 128 * 1024 * 1024  # Cho phép upload model .pt / video tối đa 128 MB

db.init_app(app)
bcrypt.init_app(app)
jwt = JWTManager(app)

UPLOAD_FOLDER = str(BASE_DIR / "uploads")
DETECTION_FOLDER = str(BASE_DIR / "detections")
CATALOG_PATH = BASE_DIR / "species_catalog.json"
MODEL_PATH = BASE_DIR / "best.pt"
SPECIALIST_MODEL_PATH = BASE_DIR / "best_3class_legacy.pt"

os.makedirs(UPLOAD_FOLDER, exist_ok=True)
os.makedirs(DETECTION_FOLDER, exist_ok=True)

# ─── THREAD-SAFE DUAL-EXPERT YOLO MODEL REGISTRY ──────────────────────────────
model_lock = threading.Lock()
model = YOLO(str(MODEL_PATH))
specialist_model = (
    YOLO(str(SPECIALIST_MODEL_PATH))
    if SPECIALIST_MODEL_PATH.exists() and len(model.names) > 3
    else None
)
MODEL_LOADED_AT = datetime.now().isoformat()

# ─── DYNAMIC SPECIES CATALOG ──────────────────────────────────────────────────
_species_lock = threading.Lock()
_species_list: List[dict] = []
_alias_to_species: Dict[str, dict] = {}

DEFAULT_META = {
    "classId": -1,
    "key": "Unknown_Species",
    "scientificName": "Unknown Species",
    "commonName": "Côn trùng chưa định danh",
    "englishName": "Unclassified Insect",
    "group": "unknown",
    "isBeneficial": False,
    "risk": "LOW",
    "severity": "info",
    "sizeMm": "N/A",
    "origin": "Chưa xác định",
    "identification": "Cần kiểm tra trực quan từ ảnh chụp camera.",
    "behavior": "Chưa có dữ liệu hành vi chi tiết.",
    "description": "Phát hiện đối tượng ngoài danh mục chuẩn hoặc cần cập nhật catalog.",
    "solution": "Kiểm tra lại ảnh khoanh vùng và cập nhật danh mục loài nếu cần.",
    "actionTaken": "Đã lưu ảnh & gắn cờ kiểm tra thủ công",
}


def reload_species_catalog() -> List[dict]:
    global _species_list, _alias_to_species
    fallback_catalog = BASE_DIR.parent.parent / "train_hornet" / "species_catalog.json"
    if not CATALOG_PATH.exists() and fallback_catalog.exists():
        shutil.copy2(fallback_catalog, CATALOG_PATH)

    loaded: List[dict] = []
    if CATALOG_PATH.exists():
        try:
            raw = json.loads(CATALOG_PATH.read_text(encoding="utf-8"))
            loaded = raw.get("species", []) if isinstance(raw, dict) else []
        except Exception as exc:
            print(f"⚠️ Không đọc được species_catalog.json: {exc}")

    alias_map: Dict[str, dict] = {}
    for sp in loaded:
        for candidate in [sp.get("key", ""), sp.get("scientificName", ""), *sp.get("aliases", [])]:
            norm = str(candidate).strip().lower().replace("-", "_")
            if norm:
                alias_map[norm] = sp
                alias_map[norm.replace("_", " ")] = sp

    with _species_lock:
        _species_list = loaded
        _alias_to_species = alias_map
    return loaded


reload_species_catalog()


def get_meta(species: str) -> dict:
    norm = (species or "").strip().lower().replace("-", "_")
    with _species_lock:
        found = _alias_to_species.get(norm) or _alias_to_species.get(norm.replace("_", " "))
    if found:
        return found
    return {
        **DEFAULT_META,
        "key": species,
        "scientificName": species.replace("_", " "),
        "commonName": species.replace("_", " "),
    }


def get_enriched_species_catalog() -> List[dict]:
    with model_lock:
        loaded_names = {str(v).strip().lower().replace("-", "_") for v in model.names.values()}

    with _species_lock:
        catalog_copy = [dict(sp) for sp in _species_list]

    known_norms = set()
    for sp in catalog_copy:
        aliases_norm = {
            str(a).strip().lower().replace("-", "_")
            for a in [sp.get("key", ""), sp.get("scientificName", ""), *sp.get("aliases", [])]
        }
        known_norms |= aliases_norm
        sp["activeInLoadedModel"] = bool(loaded_names & aliases_norm)

    # Tự động bổ sung bất kỳ lớp mới nào có trong best.pt nhưng chưa có trong file catalog
    with model_lock:
        current_names = dict(model.names)
    for cls_id, raw_name in current_names.items():
        norm = str(raw_name).strip().lower().replace("-", "_")
        if norm not in known_norms:
            extra = {
                **DEFAULT_META,
                "classId": int(cls_id),
                "key": str(raw_name),
                "scientificName": str(raw_name).replace("_", " "),
                "commonName": str(raw_name).replace("_", " "),
                "activeInLoadedModel": True,
            }
            catalog_copy.append(extra)

    return catalog_copy


def load_training_metrics() -> dict:
    metrics_json = BASE_DIR / "model_metrics.json"
    if metrics_json.exists():
        try:
            return json.loads(metrics_json.read_text(encoding="utf-8"))
        except Exception:
            pass

    results_csv = BASE_DIR.parent.parent / "train_hornet" / "results.csv"
    if results_csv.exists():
        try:
            with results_csv.open("r", encoding="utf-8") as f:
                rows = list(csv.DictReader(f))
            if rows:
                best_row = max(
                    rows,
                    key=lambda r: float(r.get("metrics/mAP50(B)", r.get("       metrics/mAP50(B)", 0)) or 0),
                )
                clean = {k.strip(): v.strip() for k, v in best_row.items() if k}
                return {
                    "epochs_trained": len(rows),
                    "best_epoch": int(float(clean.get("epoch", len(rows)))),
                    "precision": round(float(clean.get("metrics/precision(B)", 0)), 4),
                    "recall": round(float(clean.get("metrics/recall(B)", 0)), 4),
                    "mAP50": round(float(clean.get("metrics/mAP50(B)", 0)), 4),
                    "mAP50_95": round(float(clean.get("metrics/mAP50-95(B)", 0)), 4),
                }
        except Exception:
            pass
    return {"mAP50": 0.953, "mAP50_95": 0.771, "precision": 0.876, "recall": 0.897, "epochs_trained": 100}


# ─── DATABASE MIGRATION & SEEDING ─────────────────────────────────────────────
DEFAULT_CAMERAS = [
    ("camera-1", "Trạm 01 – Cửa tổ trung tâm", "Khu A, dãy thùng ong chính", "cam2_hive.mp4", "Raspberry Pi 4 + camera CSI"),
    ("camera-2", "Trạm 02 – Vườn hoa thụ phấn", "Khu B, bãi hoa", "cam3_field.mp4", "Camera IP RTSP"),
    ("camera-3", "Trạm 03 – Khu thử nghiệm", "Bàn thử mô hình", "test_hornet_result.mp4", "Video thử nghiệm"),
    ("camera-4", "Trạm 04 – Bìa rừng phía bắc", "Khu C, vành đai rừng", "cam4.mp4", "Camera ngoài trời"),
    ("camera-5", "Trạm 05 – Vườn cây ăn quả", "Khu D, vườn táo", "cam5.mp4", "Camera ngoài trời"),
    ("camera-6", "Trạm 06 – Dãy thùng ong số 2", "Khu E, trại chính", "cam6.mp4", "Raspberry Pi 4 + camera CSI"),
    ("camera-7", "Trạm 07 – Cổng phía đông", "Khu F, đồi hoa", "cam7.mp4", "Camera IP RTSP"),
    ("camera-8", "Trạm 08 – Hành lang phía nam", "Khu G, vành đai nam", "cam8.mp4", "Raspberry Pi 4 + camera CSI"),
]

LEGACY_CAMERA_NAMES = {
    "camera-1": ("Trạm 01 - Cửa Tổ Ong Trung Tâm",),
    "camera-2": ("Trạm 02 - Vườn Hoa Thụ Phấn",),
    "camera-3": ("Trạm 03 - Buồng Kiểm Định AI Lab",),
    "camera-4": ("Trạm 04 - Bìa Rừng Phía Bắc",),
    "camera-5": ("Trạm 05 - Vườn Cây Ăn Quả",),
    "camera-6": ("Trạm 06 - Dãy Thùng Ong Số 2",),
    "camera-7": ("Trạm 07 - Cổng Thu Phấn Phía Đông",),
    "camera-8": ("Trạm 08 - Hành Lang Bảo Vệ Tổ",),
}

DEFAULT_RULES = [
    (
        "rule-velutina-critical",
        "Xua đuổi khẩn cấp Ong bắp cày chân vàng (Vespa velutina)",
        None,
        "Tất cả Camera",
        "hornet_critical",
        {"type": "species", "data": {"species": "Vespa_velutina", "minConfidence": 45, "description": "Kích hoạt ngay khi phát hiện ong bắp cày xâm lấn mức Critical"}},
        "ultrasonic_and_telegram",
        True,
        "always",
        ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"],
    ),
    (
        "rule-giant-hornet",
        "Báo động đỏ Ong bắp cày khổng lồ & Đóng lưới chắn 5.5mm",
        None,
        "Tất cả Camera",
        "giant_hornet_scout",
        {"type": "species", "data": {"species": "Vespa_mandarinia", "minConfidence": 40, "description": "Ngăn ong trinh sát đánh dấu pheromone lên tổ ong mật"}},
        "close_gate_and_alarm",
        True,
        "always",
        ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"],
    ),
    (
        "rule-crabro-warning",
        "Cảnh báo mật độ Ong bắp cày châu Âu (Vespa crabro)",
        "camera-1",
        "Trạm 01 – Cửa tổ trung tâm",
        "hornet_warning",
        {"type": "species", "data": {"species": "Vespa_crabro", "minConfidence": 50, "description": "Ghi hình & gửi cảnh báo mức Warning"}},
        "notify_and_record",
        True,
        "always",
        ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"],
    ),
    (
        "rule-honeybee-safe",
        "Chế độ bảo vệ Ong mật (Apis mellifera) — Chống báo động giả",
        None,
        "Tất cả Camera",
        "beneficial_bee_activity",
        {"type": "species", "data": {"species": "Apis_mellifera", "minConfidence": 35, "description": "Ghi nhận lưu lượng ong mật, tắt còi xua đuổi"}},
        "log_healthy_traffic",
        True,
        "daytime",
        ["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"],
    ),
]


def _ensure_schema_columns() -> None:
    """Bổ sung an toàn các cột mới nếu bảng cũ đã tồn tại trong MySQL/SQLite."""
    inspector = sa_inspect(db.engine)
    existing_tables = set(inspector.get_table_names())

    migrations = {
        "users": [("age", "INTEGER DEFAULT 25")],
        "detection_events": [
            ("annotated_filename", "VARCHAR(200)"),
            ("temperature", "FLOAT"),
            ("humidity", "FLOAT"),
        ],
        "cameras": [("filters_json", "TEXT")],
    }
    for table_name, cols in migrations.items():
        if table_name not in existing_tables:
            continue
        present = {c["name"] for c in inspector.get_columns(table_name)}
        for col_name, col_type in cols:
            if col_name not in present:
                try:
                    db.session.execute(sa_text(f"ALTER TABLE {table_name} ADD COLUMN {col_name} {col_type}"))
                    db.session.commit()
                except Exception:
                    db.session.rollback()


def init_db() -> None:
    global ACTIVE_DB_URI, ACTIVE_DB_ENGINE
    with app.app_context():
        try:
            db.create_all()
        except Exception as exc:
            # Nếu MySQL mở cổng TCP nhưng sai user/database chưa tạo -> fallback an toàn sang SQLite
            print(f"⚠️ Kết nối MySQL gặp lỗi ({exc}), tự động chuyển sang SQLite cục bộ.")
            sqlite_path = BASE_DIR / "hornetai_local.db"
            ACTIVE_DB_URI = f"sqlite:///{sqlite_path.as_posix()}"
            ACTIVE_DB_ENGINE = "sqlite"
            app.config["SQLALCHEMY_DATABASE_URI"] = ACTIVE_DB_URI
            db.engine.dispose()
            db.create_all()

        _ensure_schema_columns()

        if not User.query.filter_by(username="admin").first():
            admin = User(username="admin", full_name="Quản trị viên HornetAI", role="admin", age=28)
            admin.set_password("admin123")
            db.session.add(admin)
            db.session.commit()
            print("✅ Đã khởi tạo tài khoản mặc định: admin / admin123")

        if Camera.query.count() == 0:
            default_filters = json.dumps([
                {"filter_id": "vespa_velutina", "filter_name": "VespaVelutina", "enabled": True},
                {"filter_id": "vespa_crabro", "filter_name": "VespaCrabro", "enabled": True},
                {"filter_id": "apis_mellifera", "filter_name": "HoneybeeSafeGuard", "enabled": True},
            ])
            for cid, cname, cloc, video_file, cmodel in DEFAULT_CAMERAS:
                video_exists = (Path(UPLOAD_FOLDER) / video_file).exists()
                db.session.add(
                    Camera(
                        id=cid,
                        name=cname,
                        location=cloc,
                        rtsp_url=video_file,
                        status="online" if video_exists else "offline",
                        model=cmodel,
                        filters_json=default_filters,
                        is_active=True,
                    )
                )
            db.session.commit()
            print(f"✅ Đã khởi tạo {len(DEFAULT_CAMERAS)} trạm Camera mặc định.")

        # Đổi tên trạm mẫu kiểu cũ ("Trạm 01 - Cửa Tổ Ong Trung Tâm") sang tên mới, cả trong nhật ký cũ
        for cid, cname, cloc, _video, cmodel in DEFAULT_CAMERAS:
            cam = db.session.get(Camera, cid)
            if cam and cam.name in LEGACY_CAMERA_NAMES.get(cid, ()):
                old_name = cam.name
                cam.name, cam.location, cam.model = cname, cloc, cmodel
                DetectionEvent.query.filter_by(camera_id=cid, camera_name=old_name).update(
                    {"camera_name": cname, "location": cloc}
                )
        db.session.commit()

        if AutomationRule.query.count() == 0:
            for rid, rname, cam_id, cam_name, ev, cond, act, en, sched, days in DEFAULT_RULES:
                db.session.add(
                    AutomationRule(
                        id=rid,
                        name=rname,
                        camera_id=cam_id,
                        camera_name=cam_name,
                        event=ev,
                        condition_json=json.dumps(cond, ensure_ascii=False),
                        action=act,
                        enabled=en,
                        schedule=sched,
                        days_json=json.dumps(days),
                    )
                )
            db.session.commit()


# ─── PUB/SUB SSE ──────────────────────────────────────────────────────────────
_subscribers: list = []
_sub_lock = threading.Lock()


def _publish(event: dict) -> None:
    with _sub_lock:
        dead = []
        for q in _subscribers:
            try:
                q.put_nowait(event)
            except Exception:
                dead.append(q)
        for q in dead:
            _subscribers.remove(q)


def _subscribe() -> qmod.Queue:
    q = qmod.Queue()
    with _sub_lock:
        _subscribers.append(q)
    return q


def _unsubscribe(q: qmod.Queue) -> None:
    with _sub_lock:
        try:
            _subscribers.remove(q)
        except ValueError:
            pass


camera_last_alert: Dict[str, float] = {}
camera_lock = threading.Lock()

# ─── CẤU HÌNH THÔNG BÁO ───────────────────────────────────────────────────────
# Luồng gửi: camera/ảnh → YOLO → có ong bắp cày (đạt mức tối thiểu) và trạm đã qua
# thời gian chờ → lưu nhật ký → (1) đẩy SSE tới trang quản trị đang mở,
# (2) gửi Telegram về điện thoại nếu đã cấu hình bot.
TELEGRAM_TOKEN = os.environ.get("TELEGRAM_BOT_TOKEN") or os.environ.get("TELEGRAM_TOKEN", "")
TELEGRAM_CHAT_ID = os.environ.get("TELEGRAM_CHAT_ID", "")

NOTIFY_SETTING_KEY = "notify_config"
NOTIFY_DEFAULTS = {
    "telegramEnabled": True,
    "telegramToken": "",
    "telegramChatId": "",
    "minSeverity": "warning",      # warning = báo cả loài cần theo dõi; critical = chỉ loài nguy hiểm
    "cooldownSeconds": 30,         # mỗi trạm gửi tối đa 1 cảnh báo trong khoảng này
}
SEVERITY_RANK = {"info": 0, "warning": 1, "critical": 2}
_notify_cache: Dict[str, object] = {"at": 0.0, "cfg": None}
_last_telegram: Dict[str, object] = {"ok": None, "at": None, "error": None}


def get_notify_config(fresh: bool = False) -> dict:
    now_ts = time.time()
    if not fresh and _notify_cache["cfg"] is not None and now_ts - float(_notify_cache["at"]) < 5:
        return dict(_notify_cache["cfg"])  # type: ignore[arg-type]
    cfg = dict(NOTIFY_DEFAULTS)
    try:
        with app.app_context():
            row = db.session.get(Setting, NOTIFY_SETTING_KEY)
            if row and row.value:
                cfg.update(json.loads(row.value))
    except Exception:
        pass
    cfg["tokenSource"] = "db" if cfg.get("telegramToken") else ("env" if TELEGRAM_TOKEN else "none")
    if not cfg.get("telegramToken"):
        cfg["telegramToken"] = TELEGRAM_TOKEN
    if not cfg.get("telegramChatId"):
        cfg["telegramChatId"] = TELEGRAM_CHAT_ID
    _notify_cache.update({"at": now_ts, "cfg": dict(cfg)})
    return cfg


def alert_cooldown() -> float:
    try:
        return max(5.0, float(get_notify_config().get("cooldownSeconds", 30)))
    except Exception:
        return 30.0


MONITOR_SETTING_KEY = "monitor_config"
MONITOR_DEFAULTS = {"enabled": False, "intervalSeconds": 2.0}
_monitor_cache: Dict[str, object] = {"at": 0.0, "cfg": None}


def get_monitor_config(fresh: bool = False) -> dict:
    """Giám sát liên tục: máy chủ tự quét các trạm kể cả khi không ai mở xem."""
    now_ts = time.time()
    if not fresh and _monitor_cache["cfg"] is not None and now_ts - float(_monitor_cache["at"]) < 5:
        return dict(_monitor_cache["cfg"])  # type: ignore[arg-type]
    cfg = dict(MONITOR_DEFAULTS)
    try:
        with app.app_context():
            row = db.session.get(Setting, MONITOR_SETTING_KEY)
            if row and row.value:
                cfg.update(json.loads(row.value))
    except Exception:
        pass
    _monitor_cache.update({"at": now_ts, "cfg": dict(cfg)})
    return cfg


def should_alert(summary: dict) -> bool:
    """Có gửi cảnh báo hay không: phải có ong gây hại và đạt mức tối thiểu đã cài."""
    if summary.get("threatCount", 0) <= 0:
        return False
    min_rank = SEVERITY_RANK.get(str(get_notify_config().get("minSeverity", "warning")), 1)
    return SEVERITY_RANK.get(summary.get("overallSeverity", "info"), 0) >= min_rank


def _telegram_call(method: str, data: dict, files: Optional[dict] = None) -> Tuple[bool, str]:
    cfg = get_notify_config()
    token = cfg.get("telegramToken")
    if not token or not cfg.get("telegramChatId"):
        return False, "Chưa cài mã bot hoặc mã cuộc trò chuyện Telegram"
    try:
        res = req.post(
            f"https://api.telegram.org/bot{token}/{method}",
            data={"chat_id": cfg["telegramChatId"], **data},
            files=files,
            timeout=10,
        )
        body = res.json() if res.headers.get("content-type", "").startswith("application/json") else {}
        if res.ok and body.get("ok"):
            return True, ""
        return False, str(body.get("description") or f"HTTP {res.status_code}")
    except Exception as exc:
        return False, str(exc)


def _record_telegram(ok: bool, error: str) -> None:
    _last_telegram.update({"ok": ok, "at": datetime.now().isoformat(), "error": error or None})


SEVERITY_TEXT = {"critical": "Nguy hiểm", "warning": "Cần theo dõi", "info": "Thông tin"}


def send_telegram(event: dict) -> None:
    cfg = get_notify_config()
    if not cfg.get("telegramEnabled") or not cfg.get("telegramToken") or not cfg.get("telegramChatId"):
        return
    species = (event.get("dominantCommonName") or event.get("dominantSpecies") or "Chưa rõ loài")
    species = str(species).split(" (")[0].replace("_", " ")
    caption = (
        f"HornetAI – {SEVERITY_TEXT.get(event.get('overallSeverity', 'info'), 'Cảnh báo')}\n"
        f"{event.get('threatCount', event.get('count', 0))} con {species}\n"
        f"Trạm: {event.get('cameraName')} ({event.get('location')})\n"
        f"Lúc: {str(event.get('timestamp', ''))[:19].replace('T', ' ')}\n"
        f"Nên làm: {event.get('recommendedAction', 'Kiểm tra cửa tổ')}"
    )
    ann_file = event.get("annotatedFilename")
    img_path = (
        os.path.join(DETECTION_FOLDER, ann_file)
        if ann_file and os.path.exists(os.path.join(DETECTION_FOLDER, ann_file))
        else os.path.join(UPLOAD_FOLDER, event.get("filename", ""))
    )
    if os.path.isfile(img_path):
        with open(img_path, "rb") as photo:
            ok, err = _telegram_call("sendPhoto", {"caption": caption}, files={"photo": photo})
    else:
        ok, err = _telegram_call("sendMessage", {"text": caption})
    _record_telegram(ok, err)
    if not ok:
        print(f"❌ Telegram: {err}")


# ─── DETECTION HELPERS ────────────────────────────────────────────────────────
def build_detection_entry(
    species: str,
    confidence: float,
    bbox: Optional[List[float]] = None,
    bbox_norm: Optional[List[float]] = None,
) -> dict:
    meta = get_meta(species)
    return {
        "species":        meta["key"],
        "scientificName": meta["scientificName"],
        "commonName":     meta["commonName"],
        "confidence":     round(confidence * 100, 1),
        "risk":           meta["risk"],
        "severity":       meta["severity"],
        "isBeneficial":   bool(meta.get("isBeneficial", False)),
        "group":          meta.get("group", "unknown"),
        "description":    meta["description"],
        "solution":       meta["solution"],
        "actionTaken":    meta["actionTaken"],
        "bbox":           [round(float(v), 1) for v in bbox] if bbox else None,
        "bboxNorm":       [round(float(v), 4) for v in bbox_norm] if bbox_norm else None,
    }


def summarize_detections(detections: List[dict]) -> dict:
    if not detections:
        return {
            "overallSeverity": "info",
            "dominantSpecies": None,
            "dominantCommonName": None,
            "threatCount": 0,
            "beneficialCount": 0,
            "recommendedAction": "Không phát hiện mối đe dọa.",
        }

    threats = [d for d in detections if not d.get("isBeneficial", False)]
    beneficials = [d for d in detections if d.get("isBeneficial", False)]

    severity_order = {"critical": 0, "warning": 1, "info": 2}
    pool = threats if threats else detections
    overall_severity = min((d["severity"] for d in pool), key=lambda s: severity_order.get(s, 99))
    if not threats:
        overall_severity = "info"

    dom_species = Counter(d["species"] for d in pool).most_common(1)[0][0]
    dom_meta = get_meta(dom_species)

    return {
        "overallSeverity": overall_severity,
        "dominantSpecies": dom_species,
        "dominantCommonName": dom_meta["commonName"],
        "threatCount": len(threats),
        "beneficialCount": len(beneficials),
        "recommendedAction": dom_meta["solution"],
    }


NEW_FINEGRAINED_SPECIES = {"Vespa_mandarinia", "Vespa_tropica", "Apis_mellifera", "Bombus_sp"}


def _box_overlap_metrics(a: List[float], b: List[float]) -> Tuple[float, float]:
    ix1, iy1 = max(a[0], b[0]), max(a[1], b[1])
    ix2, iy2 = min(a[2], b[2]), min(a[3], b[3])
    iw, ih = max(0.0, ix2 - ix1), max(0.0, iy2 - iy1)
    inter = iw * ih
    if inter <= 0.0:
        return 0.0, 0.0
    area_a = max(1.0, (a[2] - a[0]) * (a[3] - a[1]))
    area_b = max(1.0, (b[2] - b[0]) * (b[3] - b[1]))
    iou = inter / (area_a + area_b - inter)
    contain = inter / min(area_a, area_b)
    return iou, contain


def _draw_annotated_frame(frame: np.ndarray, detections: List[dict]) -> np.ndarray:
    canvas = frame.copy()
    for det in detections:
        bbox = det.get("bbox")
        if not bbox:
            continue
        x1, y1, x2, y2 = [int(round(v)) for v in bbox]
        if det.get("isBeneficial"):
            bgr_col = (95, 170, 45)    # Forest Emerald (Safe Bee)
        elif det.get("severity") == "critical":
            bgr_col = (42, 58, 218)    # Terracotta Crimson (Critical Hornet)
        else:
            bgr_col = (28, 145, 224)   # Harvest Ochre (Warning)

        cv2.rectangle(canvas, (x1, y1), (x2, y2), bgr_col, 2)
        label = f"{det.get('scientificName') or det['species']} {det['confidence']:.1f}%"
        (tw, th), _ = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, 0.55, 2)
        ly = max(th + 8, y1)
        cv2.rectangle(canvas, (x1, ly - th - 8), (x1 + tw + 10, ly), bgr_col, -1)
        cv2.putText(
            canvas,
            label,
            (x1 + 5, ly - 5),
            cv2.FONT_HERSHEY_SIMPLEX,
            0.55,
            (250, 250, 250),
            2,
            cv2.LINE_AA,
        )
    return canvas


def run_yolo_on_bgr(frame: np.ndarray, conf: float = 0.30) -> Tuple[List[dict], np.ndarray, float]:
    """
    Chạy suy luận Hợp nhất Đồng thuận Kép (Dual-Expert Consensus):
    - Mô hình chính `best.pt` nhận diện toàn diện 7 loài ong (cả ong xâm lấn mới & ong mật/ong nghệ có lợi).
    - Mô hình chuyên gia 100-epoch `best_3class_legacy.pt` củng cố độ chính xác & Recall cho V. velutina / V. crabro.
    """
    t0 = time.perf_counter()
    h, w = frame.shape[:2]
    primary_conf = max(0.18, min(conf, 0.85))

    with model_lock:
        p_res = model(frame, conf=primary_conf, iou=0.45, agnostic_nms=True, verbose=False)[0]
        p_names = dict(model.names)
        s_res = (
            specialist_model(frame, conf=max(0.45, primary_conf), iou=0.45, agnostic_nms=True, verbose=False)[0]
            if specialist_model is not None
            else None
        )
        s_names = dict(specialist_model.names) if specialist_model is not None else {}

    fused_raw: List[Tuple[str, float, List[float]]] = []
    if p_res.boxes is not None:
        for box in p_res.boxes:
            cid = int(box.cls[0])
            sp = str(p_names.get(cid, f"class_{cid}"))
            sc = float(box.conf[0])
            xyxy = [float(v) for v in box.xyxy[0].tolist()]
            fused_raw.append((sp, sc, xyxy))

    if s_res is not None and s_res.boxes is not None:
        for sbox in s_res.boxes:
            scid = int(sbox.cls[0])
            s_sp = str(s_names.get(scid, f"class_{scid}"))
            s_sc = float(sbox.conf[0])
            s_xyxy = [float(v) for v in sbox.xyxy[0].tolist()]

            best_idx = -1
            best_iou = 0.0
            best_contain = 0.0
            for idx, (_, _, p_xyxy) in enumerate(fused_raw):
                iou_val, contain_val = _box_overlap_metrics(p_xyxy, s_xyxy)
                if max(iou_val, contain_val * 0.75) > max(best_iou, best_contain * 0.75):
                    best_iou = iou_val
                    best_contain = contain_val
                    best_idx = idx

            if (best_iou >= 0.30 or best_contain >= 0.55) and best_idx >= 0:
                p_sp, p_sc, p_xyxy = fused_raw[best_idx]
                # Nếu mô hình 7 loài tự tin nhận ra 1 trong 4 loài mở rộng (Ong mật, Ong nghệ, Ong khổng lồ, Ong vò vẽ) -> giữ nguyên nhãn chi tiết
                if p_sp in NEW_FINEGRAINED_SPECIES and p_sc >= 0.28:
                    merged_sc = min(0.99, max(p_sc, 0.75 * p_sc + 0.25 * s_sc))
                    fused_raw[best_idx] = (p_sp, merged_sc, p_xyxy)
                elif p_sp == s_sp:
                    merged_sc = min(0.99, max(p_sc, s_sc) + 0.04)
                    fused_raw[best_idx] = (p_sp, merged_sc, p_xyxy)
                elif s_sc > p_sc + 0.22:
                    fused_raw[best_idx] = (s_sp, s_sc, s_xyxy)
            elif best_iou < 0.20 and best_contain < 0.35 and s_sc >= 0.58 and s_sp in ("Vespa_velutina", "Vespa_crabro"):
                # Bù lại cá thể ong bắp cày bay xa hoặc mờ chuyển động mà chuyên gia 100-epoch bắt được rõ
                fused_raw.append((s_sp, s_sc, s_xyxy))

    detections: List[dict] = []
    for sp, sc, (x1, y1, x2, y2) in fused_raw:
        if sc < conf:
            continue
        norm = [x1 / max(w, 1), y1 / max(h, 1), x2 / max(w, 1), y2 / max(h, 1)]
        detections.append(build_detection_entry(sp, sc, [x1, y1, x2, y2], norm))

    annotated = _draw_annotated_frame(frame, detections)
    elapsed_ms = round((time.perf_counter() - t0) * 1000.0, 1)
    return detections, annotated, elapsed_ms


def persist_and_dispatch_event(
    detections: List[dict],
    raw_frame: np.ndarray,
    annotated_frame: np.ndarray,
    cam_id: str,
    cam_name: str,
    location: str,
    source: str = "stream",
    temperature: Optional[float] = None,
    humidity: Optional[float] = None,
    existing_raw_filename: Optional[str] = None,
) -> dict:
    summary = summarize_detections(detections)
    event_id = str(uuid.uuid4())

    raw_filename = existing_raw_filename or f"{event_id}.jpg"
    raw_path = os.path.join(UPLOAD_FOLDER, raw_filename)
    if not existing_raw_filename:
        cv2.imwrite(raw_path, raw_frame)

    annotated_filename = f"{event_id}_annotated.jpg"
    ann_path = os.path.join(DETECTION_FOLDER, annotated_filename)
    cv2.imwrite(ann_path, annotated_frame)

    now_dt = datetime.now()
    event = {
        "id":                 event_id,
        "timestamp":          now_dt.isoformat(),
        "source":             source,
        "filename":           raw_filename,
        "annotatedFilename":  annotated_filename,
        "count":              len(detections),
        "threatCount":        summary["threatCount"],
        "beneficialCount":    summary["beneficialCount"],
        "overallSeverity":    summary["overallSeverity"],
        "dominantSpecies":    summary["dominantSpecies"],
        "dominantCommonName": summary["dominantCommonName"],
        "recommendedAction":  summary["recommendedAction"],
        "detections":         detections,
        "cameraId":           cam_id,
        "cameraName":         cam_name,
        "location":           location,
        "temperature":        temperature,
        "humidity":           humidity,
        "thumbnail":          f"/uploads/{raw_filename}",
        "annotatedUrl":       f"/detections/{annotated_filename}",
    }

    with app.app_context():
        db_event = DetectionEvent(
            id=event_id,
            timestamp=now_dt,
            source=source,
            filename=raw_filename,
            annotated_filename=annotated_filename,
            count=len(detections),
            overall_severity=summary["overallSeverity"],
            dominant_species=summary["dominantSpecies"],
            camera_id=cam_id,
            camera_name=cam_name,
            location=location,
            temperature=temperature,
            humidity=humidity,
            detections_json=json.dumps(detections, ensure_ascii=False),
        )
        db.session.add(db_event)
        db.session.commit()

    # Chỉ đẩy SSE / Telegram khi có ong gây hại đạt mức tối thiểu đã cài
    if should_alert(summary):
        _publish(event)
        threading.Thread(target=send_telegram, args=(event,), daemon=True).start()

    return event


# ═══════════════════════════════════════════════════════════════════════════════
# PUBLIC SYSTEM, SPECIES & MODEL ROUTES
# ═══════════════════════════════════════════════════════════════════════════════

@app.route("/")
def home():
    with model_lock:
        classes = dict(model.names)
    return jsonify({
        "message": "HornetAI v2.0 Backend is running",
        "databaseEngine": ACTIVE_DB_ENGINE,
        "loadedClasses": classes,
        "speciesCatalogCount": len(get_enriched_species_catalog()),
    })


@app.route("/api/v1/system/overview", methods=["GET"])
def system_overview():
    catalog = get_enriched_species_catalog()
    metrics = load_training_metrics()
    total_events = DetectionEvent.query.count()
    critical_events = DetectionEvent.query.filter_by(overall_severity="critical").count()
    warning_events = DetectionEvent.query.filter_by(overall_severity="warning").count()
    active_cameras = Camera.query.filter_by(is_active=True).count()
    online_cameras = Camera.query.filter_by(is_active=True, status="online").count()

    with model_lock:
        loaded_classes = dict(model.names)

    return jsonify({
        "systemName": "HornetAI — Hệ thống AI & IoT Bảo vệ Đàn Ong Mật",
        "version": "2.0.0",
        "databaseEngine": ACTIVE_DB_ENGINE,
        "model": {
            "weightsFile": MODEL_PATH.name,
            "loadedAt": MODEL_LOADED_AT,
            "loadedClasses": loaded_classes,
            "loadedClassCount": len(loaded_classes),
            "supportedCatalogCount": len(catalog),
            "metrics": metrics,
        },
        "stats": {
            "totalDetections": total_events,
            "criticalAlerts": critical_events,
            "warningAlerts": warning_events,
            "totalCameras": active_cameras,
            "onlineCameras": online_cameras,
            "speciesInCatalog": len(catalog),
            "beneficialSpeciesCount": sum(1 for s in catalog if s.get("isBeneficial")),
            "invasiveSpeciesCount": sum(1 for s in catalog if not s.get("isBeneficial")),
        },
    })


@app.route("/api/v1/species", methods=["GET"])
def list_species():
    group_filter = request.args.get("group", "").strip().lower()
    catalog = get_enriched_species_catalog()
    if group_filter == "beneficial":
        catalog = [s for s in catalog if s.get("isBeneficial")]
    elif group_filter in ("threat", "invasive"):
        catalog = [s for s in catalog if not s.get("isBeneficial")]
    return jsonify(catalog)


@app.route("/api/v1/species/<species_key>", methods=["GET"])
def get_species_detail(species_key: str):
    meta = get_meta(species_key)
    if meta["key"] == "Unknown_Species":
        return jsonify({"error": "Species not found"}), 404
    return jsonify(meta)


@app.route("/api/v1/model/info", methods=["GET"])
def get_model_info():
    with model_lock:
        classes = dict(model.names)
    return jsonify({
        "weightsPath": str(MODEL_PATH),
        "weightsSizeMb": round(MODEL_PATH.stat().st_size / (1024 * 1024), 2) if MODEL_PATH.exists() else 0,
        "loadedAt": MODEL_LOADED_AT,
        "classes": classes,
        "classCount": len(classes),
        "metrics": load_training_metrics(),
        "colabNotebookUrl": "https://colab.research.google.com/drive/1d1iADPkSW__ehiOoRlafPUoHPaxJKgCb",
    })


@app.route("/api/v1/model/upload", methods=["POST"])
@jwt_required()
def upload_new_model():
    """Cho phép nạp nóng file best.pt (+ tùy chọn species_catalog.json & model_metrics.json) sau khi train trên Colab."""
    global model, MODEL_LOADED_AT
    claims = get_jwt()
    if claims.get("role") != "admin":
        return jsonify({"error": "Chỉ tài khoản Admin mới được phép cập nhật trọng số AI"}), 403

    if "weights" not in request.files:
        return jsonify({"error": "Vui lòng chọn tệp trọng số .pt (trường 'weights')"}), 400

    weights_file = request.files["weights"]
    if not (weights_file.filename or "").lower().endswith(".pt"):
        return jsonify({"error": "Tệp trọng số phải có định dạng .pt"}), 400

    temp_pt = BASE_DIR / f"upload_candidate_{uuid.uuid4().hex[:8]}.pt"
    weights_file.save(str(temp_pt))

    try:
        candidate_model = YOLO(str(temp_pt))
        new_classes = dict(candidate_model.names)
    except Exception as exc:
        temp_pt.unlink(missing_ok=True)
        return jsonify({"error": f"Tệp .pt không hợp lệ hoặc lỗi kiến trúc YOLO: {exc}"}), 400

    backup_pt = BASE_DIR / "best_backup.pt"
    with model_lock:
        if MODEL_PATH.exists():
            shutil.copy2(MODEL_PATH, backup_pt)
        shutil.move(str(temp_pt), str(MODEL_PATH))
        model = YOLO(str(MODEL_PATH))
        MODEL_LOADED_AT = datetime.now().isoformat()

    if "catalog" in request.files:
        cat_file = request.files["catalog"]
        try:
            parsed = json.loads(cat_file.read().decode("utf-8"))
            if isinstance(parsed, dict) and "species" in parsed:
                CATALOG_PATH.write_text(json.dumps(parsed, indent=2, ensure_ascii=False), encoding="utf-8")
                reload_species_catalog()
        except Exception:
            pass

    if "metrics" in request.files:
        try:
            mdata = json.loads(request.files["metrics"].read().decode("utf-8"))
            (BASE_DIR / "model_metrics.json").write_text(
                json.dumps(mdata, indent=2, ensure_ascii=False), encoding="utf-8"
            )
        except Exception:
            pass

    return jsonify({
        "message": "Đã nạp nóng mô hình AI mới thành công!",
        "loadedAt": MODEL_LOADED_AT,
        "classes": new_classes,
        "classCount": len(new_classes),
    })


# ═══════════════════════════════════════════════════════════════════════════════
# AUTH & USER MANAGEMENT ROUTES
# ═══════════════════════════════════════════════════════════════════════════════

@app.route("/auth/login", methods=["POST"])
def login():
    data = request.get_json() or {}
    username = (data.get("username") or "").strip()
    password = data.get("password") or ""

    if not username or not password:
        return jsonify({"error": "Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu"}), 400

    user = User.query.filter_by(username=username, is_active=True).first()
    if not user or not user.check_password(password):
        return jsonify({"error": "Sai tên đăng nhập hoặc mật khẩu"}), 401

    access_token = create_access_token(
        identity=str(user.id),
        additional_claims={"role": user.role, "username": user.username},
    )
    return jsonify({"token": access_token, "user": user.to_dict()})


def _require_admin():
    """Trả về phản hồi lỗi nếu người gọi không phải quản trị viên, ngược lại None."""
    if get_jwt().get("role") != "admin":
        return jsonify({"error": "Chỉ quản trị viên được làm việc này"}), 403
    return None


@app.route("/auth/register", methods=["POST"])
def register():
    data = request.get_json() or {}
    username = (data.get("username") or "").strip()
    password = data.get("password") or ""
    full_name = (data.get("full_name") or "").strip()
    role = "worker"  # tự đăng ký chỉ tạo tài khoản người vận hành; quyền quản trị do admin cấp

    if not username or not password or not full_name:
        return jsonify({"error": "Vui lòng nhập đầy đủ thông tin"}), 400
    if len(username) < 3:
        return jsonify({"error": "Tên đăng nhập phải ít nhất 3 ký tự"}), 400
    if len(password) < 6:
        return jsonify({"error": "Mật khẩu phải ít nhất 6 ký tự"}), 400
    if role not in ["admin", "worker"]:
        return jsonify({"error": "Vai trò không hợp lệ"}), 400
    if User.query.filter_by(username=username).first():
        return jsonify({"error": "Tên đăng nhập đã tồn tại"}), 409

    new_user = User(username=username, full_name=full_name, role=role)
    new_user.set_password(password)
    db.session.add(new_user)
    db.session.commit()
    return jsonify({"message": "Đăng ký thành công", "user": new_user.to_dict()}), 201


@app.route("/auth/me", methods=["GET"])
@jwt_required()
def get_me():
    user = db.session.get(User, int(get_jwt_identity()))
    if not user:
        return jsonify({"error": "User not found"}), 404
    return jsonify(user.to_dict())


@app.route("/auth/change-password", methods=["POST"])
@jwt_required()
def change_password():
    user = db.session.get(User, int(get_jwt_identity()))
    data = request.get_json() or {}
    old_pass = data.get("old_password", "")
    new_pass = data.get("new_password", "")

    if not user or not user.check_password(old_pass):
        return jsonify({"error": "Mật khẩu hiện tại không đúng"}), 400
    if len(new_pass) < 6:
        return jsonify({"error": "Mật khẩu mới phải ít nhất 6 ký tự"}), 400

    user.set_password(new_pass)
    db.session.commit()
    return jsonify({"message": "Đã đổi mật khẩu thành công"})


# Endpoints tương thích userService.ts trong Settings -> User Tab
@app.route("/api/v1/users/profiles", methods=["GET"])
@jwt_required()
def list_user_profiles():
    users = User.query.filter_by(is_active=True).all()
    return jsonify([u.to_dict() for u in users])


@app.route("/api/v1/users/profile/<username>", methods=["GET"])
def get_user_profile(username: str):
    user = User.query.filter_by(username=username, is_active=True).first()
    if not user:
        return jsonify({"error": "User not found"}), 404
    return jsonify(user.to_dict())


@app.route("/api/v1/users/profile", methods=["POST"])
@jwt_required()
def create_user_profile():
    denied = _require_admin()
    if denied:
        return denied
    if request.content_type and "multipart/form-data" in request.content_type:
        username = (request.form.get("username") or "").strip()
        full_name = (request.form.get("full_name") or "").strip()
        age = int(request.form.get("age") or 25)
        role = request.form.get("role") or "worker"
        password = request.form.get("password") or "hornet123"
        avatar_url = None
        if "photo" in request.files:
            photo = request.files["photo"]
            fname = f"avatar_{uuid.uuid4().hex[:10]}.jpg"
            photo.save(os.path.join(UPLOAD_FOLDER, fname))
            avatar_url = f"/uploads/{fname}"
    else:
        data = request.get_json() or {}
        username = (data.get("username") or "").strip()
        full_name = (data.get("full_name") or "").strip()
        age = int(data.get("age") or 25)
        role = data.get("role") or "worker"
        password = data.get("password") or "hornet123"
        avatar_url = data.get("avatar_url")

    if not username or not full_name:
        return jsonify({"error": "Cần nhập họ tên và tên đăng nhập"}), 400
    if len(username) < 3:
        return jsonify({"error": "Tên đăng nhập phải ít nhất 3 ký tự"}), 400
    if len(password) < 6:
        return jsonify({"error": "Mật khẩu phải ít nhất 6 ký tự"}), 400
    if role not in ("admin", "worker"):
        return jsonify({"error": "Vai trò không hợp lệ"}), 400
    if User.query.filter_by(username=username).first():
        return jsonify({"error": "Tên đăng nhập đã tồn tại"}), 409

    new_u = User(username=username, full_name=full_name, age=age, role=role, avatar_url=avatar_url)
    new_u.set_password(password)
    db.session.add(new_u)
    db.session.commit()
    return jsonify(new_u.to_dict()), 201


@app.route("/api/v1/users/profile/<username>", methods=["DELETE"])
@jwt_required()
def delete_user_profile(username: str):
    denied = _require_admin()
    if denied:
        return denied
    me = db.session.get(User, int(get_jwt_identity()))
    if me and me.username == username:
        return jsonify({"error": "Không thể tự khoá tài khoản của chính mình"}), 400
    if username == "admin":
        return jsonify({"error": "Không thể xóa tài khoản quản trị mặc định"}), 400
    user = User.query.filter_by(username=username).first()
    if not user:
        return jsonify({"error": "User not found"}), 404
    user.is_active = False
    db.session.commit()
    return jsonify({"message": f"Đã vô hiệu hóa người dùng {username}"})


# ═══════════════════════════════════════════════════════════════════════════════
# SETTINGS & AUTOMATION RULES ROUTES
# ═══════════════════════════════════════════════════════════════════════════════

@app.route("/settings", methods=["GET"])
@jwt_required(optional=True)
def get_settings():
    settings = Setting.query.filter(Setting.key.notin_([NOTIFY_SETTING_KEY, MONITOR_SETTING_KEY])).all()
    result = {}
    for s in settings:
        try:
            result[s.key] = json.loads(s.value)
        except Exception:
            result[s.key] = s.value
    return jsonify(result)


@app.route("/settings", methods=["POST"])
@jwt_required()
def save_settings():
    data = request.get_json() or {}
    for key, value in data.items():
        setting = db.session.get(Setting, key)
        if setting:
            setting.value = json.dumps(value, ensure_ascii=False)
            setting.updated_at = datetime.utcnow()
        else:
            db.session.add(Setting(key=key, value=json.dumps(value, ensure_ascii=False)))
    db.session.commit()
    return jsonify({"message": "Đã lưu cấu hình hệ thống"})


@app.route("/settings/<key>", methods=["GET"])
@jwt_required(optional=True)
def get_setting(key: str):
    setting = db.session.get(Setting, key)
    if not setting:
        return jsonify({"error": "Key not found"}), 404
    try:
        return jsonify({key: json.loads(setting.value)})
    except Exception:
        return jsonify({key: setting.value})


@app.route("/api/v1/rules", methods=["GET"])
@app.route("/api/v1/rules/", methods=["GET"])
def get_rules():
    rules = AutomationRule.query.order_by(AutomationRule.created_at.desc()).all()
    return jsonify([r.to_dict() for r in rules])


@app.route("/api/v1/cameras/<cam_id>/rules", methods=["GET"])
def get_camera_rules(cam_id: str):
    rules = AutomationRule.query.filter(
        (AutomationRule.camera_id == cam_id) | (AutomationRule.camera_id.is_(None))
    ).all()
    return jsonify([r.to_dict() for r in rules])


@app.route("/api/v1/rules", methods=["POST"])
@app.route("/api/v1/rules/", methods=["POST"])
def create_rule():
    data = request.get_json() or {}
    rid = f"rule-{uuid.uuid4().hex[:8]}"
    rule = AutomationRule(
        id=rid,
        name=data.get("name", "Luật bảo vệ tổ ong mới"),
        camera_id=data.get("cameraId"),
        camera_name=data.get("cameraName") or "Tất cả Camera",
        event=data.get("event", "hornet_critical"),
        condition_json=json.dumps(data.get("condition", {}), ensure_ascii=False),
        action=data.get("action", "ultrasonic_and_telegram"),
        enabled=bool(data.get("enabled", True)),
        schedule=data.get("schedule", "always"),
        days_json=json.dumps(data.get("days", [])),
    )
    db.session.add(rule)
    db.session.commit()
    return jsonify(rule.to_dict()), 201


@app.route("/api/v1/rules/<rule_id>", methods=["PATCH", "PUT"])
def update_rule(rule_id: str):
    rule = db.session.get(AutomationRule, rule_id)
    if not rule:
        return jsonify({"error": "Rule not found"}), 404
    data = request.get_json() or {}
    if "name" in data:
        rule.name = data["name"]
    if "cameraId" in data:
        rule.camera_id = data["cameraId"]
    if "cameraName" in data:
        rule.camera_name = data["cameraName"]
    if "event" in data:
        rule.event = data["event"]
    if "condition" in data:
        rule.condition_json = json.dumps(data["condition"], ensure_ascii=False)
    if "action" in data:
        rule.action = data["action"]
    if "enabled" in data:
        rule.enabled = bool(data["enabled"])
    if "schedule" in data:
        rule.schedule = data["schedule"]
    if "days" in data:
        rule.days_json = json.dumps(data["days"])
    db.session.commit()
    return jsonify(rule.to_dict())


@app.route("/api/v1/rules/<rule_id>", methods=["DELETE"])
def delete_rule(rule_id: str):
    rule = db.session.get(AutomationRule, rule_id)
    if not rule:
        return jsonify({"error": "Rule not found"}), 404
    db.session.delete(rule)
    db.session.commit()
    return jsonify({"message": "Đã xóa luật bảo vệ"})


# ═══════════════════════════════════════════════════════════════════════════════
# CAMERAS ROUTES (DB-BACKED, FIXED FILTERS STORAGE & STREAM STATUS)
# ═══════════════════════════════════════════════════════════════════════════════

@app.route("/api/v1/cameras", methods=["GET"])
@app.route("/api/v1/cameras/", methods=["GET"])
@jwt_required(optional=True)
def get_cameras():
    cameras = Camera.query.filter_by(is_active=True).all()
    return jsonify([c.to_dict() for c in cameras])


@app.route("/api/v1/cameras/<cam_id>", methods=["GET"])
@jwt_required(optional=True)
def get_camera_by_id(cam_id: str):
    cam = db.session.get(Camera, cam_id)
    if not cam or not cam.is_active:
        return jsonify({"error": "Camera not found"}), 404
    return jsonify(cam.to_dict())


@app.route("/api/v1/cameras/by-name/<name>", methods=["GET"])
@jwt_required(optional=True)
def get_camera_by_name(name: str):
    cam = Camera.query.filter_by(name=name, is_active=True).first()
    if not cam:
        return jsonify({"error": "Camera not found"}), 404
    return jsonify(cam.to_dict())


@app.route("/api/v1/cameras", methods=["POST"])
@app.route("/api/v1/cameras/", methods=["POST"])
@app.route("/api/v1/cameras/with-filters", methods=["POST"])
@jwt_required()
def create_camera():
    if request.content_type and "multipart/form-data" in request.content_type:
        name = (request.form.get("name") or "").strip()
        rtsp_url = (request.form.get("rtsp_url") or "").strip()
        location = (request.form.get("location") or "Khu vực trại ong").strip()
        cam_model = (request.form.get("model") or "HornetCam AI Node").strip()
        filters_raw = request.form.get("filters", "[]")
    else:
        data = request.get_json() or {}
        name = (data.get("name") or "").strip()
        rtsp_url = (data.get("rtsp_url") or "").strip()
        location = (data.get("location") or "Khu vực trại ong").strip()
        cam_model = (data.get("model") or "HornetCam AI Node").strip()
        filters_raw = data.get("filters", [])

    if not name or not rtsp_url:
        return jsonify({"error": "Cần nhập tên trạm và nguồn video"}), 400

    try:
        filters = json.loads(filters_raw) if isinstance(filters_raw, str) else filters_raw
    except Exception:
        filters = []

    cam_id = f"cam-{uuid.uuid4().hex[:8]}"
    cam = Camera(
        id=cam_id,
        name=name,
        location=location,
        rtsp_url=rtsp_url,
        status="online",
        model=cam_model,
        filters_json=json.dumps(filters, ensure_ascii=False),
        is_active=True,
    )
    db.session.add(cam)
    db.session.commit()
    return jsonify(cam.to_dict()), 201


@app.route("/api/v1/cameras/<cam_id>", methods=["PUT", "PATCH"])
@jwt_required()
def update_camera(cam_id: str):
    cam = db.session.get(Camera, cam_id)
    if not cam:
        return jsonify({"error": "Camera not found"}), 404

    if request.content_type and "multipart/form-data" in request.content_type:
        payload = request.form
    else:
        payload = request.get_json() or {}

    if payload.get("name") is not None:
        cam.name = payload.get("name")
    if payload.get("rtsp_url") is not None:
        cam.rtsp_url = payload.get("rtsp_url")
    if payload.get("location") is not None:
        cam.location = payload.get("location")
    if payload.get("model") is not None:
        cam.model = payload.get("model")
    if payload.get("status") is not None:
        cam.status = payload.get("status")

    db.session.commit()
    _thumb_cache.pop(cam_id, None)  # nguồn có thể đã đổi: ảnh xem trước cũ không còn đúng
    return jsonify(cam.to_dict())


@app.route("/api/v1/cameras/<cam_id>", methods=["DELETE"])
@jwt_required()
def delete_camera(cam_id: str):
    cam = db.session.get(Camera, cam_id)
    if not cam:
        return jsonify({"error": "Camera not found"}), 404
    cam.is_active = False
    db.session.commit()
    return jsonify({"message": "Đã xóa camera"})


@app.route("/api/v1/cameras/<cam_id>/filters", methods=["GET"])
def get_camera_filters(cam_id: str):
    cam = db.session.get(Camera, cam_id)
    if not cam:
        return jsonify({"error": "Camera not found"}), 404
    return jsonify(cam.get_filters())


@app.route("/api/v1/cameras/<cam_id>/filters", methods=["PUT"])
@jwt_required(optional=True)
def update_camera_filters(cam_id: str):
    cam = db.session.get(Camera, cam_id)
    if not cam:
        return jsonify({"error": "Camera not found"}), 404
    filters = request.get_json() or []
    cam.filters_json = json.dumps(filters, ensure_ascii=False)
    db.session.commit()
    return jsonify(cam.get_filters())


@app.route("/api/v1/streams/status", methods=["GET"])
def get_streams_status():
    cameras = Camera.query.filter_by(is_active=True, status="online").all()
    return jsonify({
        "active_streams": [
            {"camera_id": c.id, "status": c.status, "stream_url": f"/stream/{c.id}"}
            for c in cameras
        ]
    })


@app.route("/api/v1/streams/urls", methods=["GET"])
def get_streams_urls():
    cameras = Camera.query.filter_by(is_active=True).all()
    return jsonify([
        {
            "camera_id": c.id,
            "hls_url": f"/stream/{c.id}",
            "status": c.status,
            "with_detection": True,
        }
        for c in cameras
    ])


# ═══════════════════════════════════════════════════════════════════════════════
# AI DETECTION ROUTES (UPLOAD, REAL-TIME WEBCAM FRAME, RASPBERRY PI IOT, HISTORY)
# ═══════════════════════════════════════════════════════════════════════════════

@app.route("/detect", methods=["POST"])
def detect():
    if "image" not in request.files:
        return jsonify({"error": "Vui lòng tải lên tệp ảnh (trường 'image')"}), 400

    conf = float(request.form.get("conf", 0.35))
    save_history = str(request.form.get("saveHistory", "true")).lower() != "false"
    cam_id = request.form.get("cameraId", "cam-upload")
    cam_name = request.form.get("cameraName", "Phòng Thử Nghiệm AI")
    location = request.form.get("location", "Trạm Tải Ảnh Kiểm Định")

    file = request.files["image"]
    raw_filename = f"{uuid.uuid4()}.jpg"
    raw_path = os.path.join(UPLOAD_FOLDER, raw_filename)
    file.save(raw_path)

    bgr = cv2.imread(raw_path)
    if bgr is None:
        return jsonify({"error": "Tệp ảnh không hợp lệ hoặc bị hỏng"}), 400

    detections, annotated, elapsed_ms = run_yolo_on_bgr(bgr, conf=conf)
    if save_history:
        event = persist_and_dispatch_event(
            detections=detections,
            raw_frame=bgr,
            annotated_frame=annotated,
            cam_id=cam_id,
            cam_name=cam_name,
            location=location,
            source="image",
            existing_raw_filename=raw_filename,
        )
    else:
        summary = summarize_detections(detections)
        ann_name = f"preview_{raw_filename}"
        cv2.imwrite(os.path.join(DETECTION_FOLDER, ann_name), annotated)
        event = {
            "id": str(uuid.uuid4()),
            "timestamp": datetime.now().isoformat(),
            "source": "preview",
            "filename": raw_filename,
            "annotatedFilename": ann_name,
            "count": len(detections),
            **summary,
            "detections": detections,
            "cameraId": cam_id,
            "cameraName": cam_name,
            "location": location,
            "thumbnail": f"/uploads/{raw_filename}",
            "annotatedUrl": f"/detections/{ann_name}",
        }

    event["inferenceMs"] = elapsed_ms
    return jsonify(event)


@app.route("/api/v1/detect/frame", methods=["POST"])
def detect_live_webcam_frame():
    """Nhận khung hình thời gian thực từ Webcam trình duyệt và trả về toạ độ Bounding Box tốc độ cao."""
    conf = 0.35
    cam_id = "webcam-live"
    cam_name = "Webcam Trực Tiếp"
    location = "Trạm Giám Sát Cục Bộ"
    log_event = True
    bgr: Optional[np.ndarray] = None

    if request.content_type and "multipart/form-data" in request.content_type:
        if "image" in request.files:
            buf = np.frombuffer(request.files["image"].read(), dtype=np.uint8)
            bgr = cv2.imdecode(buf, cv2.IMREAD_COLOR)
        conf = float(request.form.get("conf", 0.35))
        cam_id = request.form.get("cameraId", cam_id)
        cam_name = request.form.get("cameraName", cam_name)
        location = request.form.get("location", location)
        log_event = str(request.form.get("logEvent", "true")).lower() == "true"
    else:
        data = request.get_json() or {}
        b64 = data.get("image", "")
        if "," in b64:
            b64 = b64.split(",", 1)[1]
        if b64:
            raw_bytes = base64.b64decode(b64)
            buf = np.frombuffer(raw_bytes, dtype=np.uint8)
            bgr = cv2.imdecode(buf, cv2.IMREAD_COLOR)
        conf = float(data.get("conf", 0.35))
        cam_id = data.get("cameraId", cam_id)
        cam_name = data.get("cameraName", cam_name)
        location = data.get("location", location)
        log_event = bool(data.get("logEvent", True))

    if bgr is None:
        return jsonify({"error": "Không giải mã được khung hình camera"}), 400

    h, w = bgr.shape[:2]
    detections, annotated, elapsed_ms = run_yolo_on_bgr(bgr, conf=conf)
    summary = summarize_detections(detections)

    # Nếu phát hiện mối đe dọa và hết thời gian cooldown -> tự động lưu DB & đẩy cảnh báo SSE/Telegram
    logged_event_id = None
    if log_event and summary["threatCount"] > 0:
        with camera_lock:
            now_ts = time.time()
            if now_ts - camera_last_alert.get(cam_id, 0) > alert_cooldown():
                camera_last_alert[cam_id] = now_ts
                ev = persist_and_dispatch_event(
                    detections=detections,
                    raw_frame=bgr,
                    annotated_frame=annotated,
                    cam_id=cam_id,
                    cam_name=cam_name,
                    location=location,
                    source="webcam",
                )
                logged_event_id = ev["id"]

    return jsonify({
        "frameWidth": w,
        "frameHeight": h,
        "inferenceMs": elapsed_ms,
        "count": len(detections),
        **summary,
        "detections": detections,
        "loggedEventId": logged_event_id,
    })


@app.route("/api/v1/iot/ingest", methods=["POST"])
def ingest_raspberry_pi_event():
    """API chuyên dụng cho thiết bị biên Raspberry Pi 4 gửi ảnh + telemetry nhiệt độ/độ ẩm về trung tâm."""
    if "image" not in request.files:
        return jsonify({"error": "Thiếu tệp ảnh từ Raspberry Pi (trường 'image')"}), 400

    conf = float(request.form.get("conf", 0.35))
    cam_id = request.form.get("cameraId", "rpi4-node-01")
    cam_name = request.form.get("cameraName", "Raspberry Pi 4 - Cửa Tổ")
    location = request.form.get("location", "Trạm IoT Ngoài Trời")
    station = db.session.get(Camera, cam_id)
    if station is not None:
        cam_name, location = station.name, station.location or location
    temp_raw = request.form.get("temperature")
    hum_raw = request.form.get("humidity")
    temperature = float(temp_raw) if temp_raw not in (None, "") else None
    humidity = float(hum_raw) if hum_raw not in (None, "") else None

    raw_bytes = request.files["image"].read()
    buf = np.frombuffer(raw_bytes, dtype=np.uint8)
    bgr = cv2.imdecode(buf, cv2.IMREAD_COLOR)
    if bgr is None:
        return jsonify({"error": "Ảnh từ thiết bị IoT bị lỗi"}), 400

    detections, annotated, elapsed_ms = run_yolo_on_bgr(bgr, conf=conf)
    event = persist_and_dispatch_event(
        detections=detections,
        raw_frame=bgr,
        annotated_frame=annotated,
        cam_id=cam_id,
        cam_name=cam_name,
        location=location,
        source="iot",
        temperature=temperature,
        humidity=humidity,
    )
    event["inferenceMs"] = elapsed_ms
    return jsonify(event), 201


@app.route("/history", methods=["GET"])
def get_history():
    page = request.args.get("page", 1, type=int)
    per_page = request.args.get("per_page", 50, type=int)
    severity = request.args.get("severity", "").strip().lower()
    species = request.args.get("species", "").strip()

    q = DetectionEvent.query
    if severity in ("critical", "warning", "info"):
        q = q.filter_by(overall_severity=severity)
    if species:
        q = q.filter(DetectionEvent.dominant_species.ilike(f"%{species}%"))

    events = q.order_by(DetectionEvent.timestamp.desc()).paginate(page=page, per_page=per_page, error_out=False)
    return jsonify([e.to_dict() for e in events.items])


@app.route("/history/<event_id>", methods=["GET"])
def get_history_event(event_id: str):
    event = db.session.get(DetectionEvent, event_id)
    if not event:
        return jsonify({"error": "Event not found"}), 404
    return jsonify(event.to_dict())


@app.route("/history", methods=["DELETE"])
@jwt_required()
def clear_history():
    denied = _require_admin()
    if denied:
        return denied
    # Chỉ xoá ảnh do nhật ký tạo ra; video mẫu trong uploads giữ nguyên
    removed = 0
    for ev in DetectionEvent.query.all():
        for folder, name in ((UPLOAD_FOLDER, ev.filename), (DETECTION_FOLDER, ev.annotated_filename)):
            if name and name.lower().endswith((".jpg", ".jpeg", ".png")):
                path = os.path.join(folder, name)
                if os.path.isfile(path):
                    try:
                        os.remove(path)
                        removed += 1
                    except OSError:
                        pass
    count = DetectionEvent.query.delete()
    db.session.commit()
    _thumb_cache.clear()
    return jsonify({"message": "Đã xoá toàn bộ nhật ký", "events": count, "files": removed})


# ═══════════════════════════════════════════════════════════════════════════════
# SSE & SHARED-WORKER MJPEG VIDEO STREAMING
# ═══════════════════════════════════════════════════════════════════════════════

@app.route("/events")
def stream_events():
    client_queue = _subscribe()

    def generate():
        yield "data: connected\n\n"
        try:
            while True:
                try:
                    event = client_queue.get(timeout=25)
                    yield f"data: {json.dumps(event, ensure_ascii=False)}\n\n"
                except qmod.Empty:
                    yield ": ping\n\n"
        finally:
            _unsubscribe(client_queue)

    return Response(
        generate(),
        mimetype="text/event-stream",
        headers={
            "Cache-Control": "no-cache",
            "X-Accel-Buffering": "no",
            "Access-Control-Allow-Origin": "*",
        },
    )


def _resolve_stream_target(source_key: str) -> Tuple[object, str, str, str]:
    """Ánh xạ camera ID trong DB hoặc tên file video sang nguồn OpenCV VideoCapture."""
    with app.app_context():
        cam = db.session.get(Camera, source_key)
        if cam:
            raw = (cam.rtsp_url or "").strip()
            if raw.lower() == "iot":
                return os.path.join(UPLOAD_FOLDER, "__iot_no_stream__"), cam.id, cam.name, cam.location or ""
            if raw.isdigit():
                return int(raw), cam.id, cam.name, cam.location or "Live Camera"
            if raw.startswith(("rtsp://", "rtsps://", "http://", "https://")):
                return raw, cam.id, cam.name, cam.location or "RTSP Camera"
            local_vid = os.path.join(UPLOAD_FOLDER, raw)
            return local_vid, cam.id, cam.name, cam.location or "Trại Ong"

    if source_key.isdigit():
        return int(source_key), f"usb-{source_key}", f"USB Camera {source_key}", "Local USB"
    return os.path.join(UPLOAD_FOLDER, source_key), source_key, source_key, "Live Camera"


class SharedStreamWorker:
    """Chạy YOLO đúng 1 luồng cho mỗi nguồn Camera, chia sẻ khung hình JPEG đã vẽ hộp cho nhiều người xem cùng lúc."""

    def __init__(self, source_key: str):
        self.source_key = source_key
        self.latest_jpeg: Optional[bytes] = None
        self.viewers = 0
        self.running = False
        self.lock = threading.Lock()
        self._cond = threading.Condition(self.lock)
        self._frame_seq = 0

    def add_viewer(self) -> None:
        with self.lock:
            self.viewers += 1
            self._start_locked()

    def ensure_running(self) -> None:
        with self.lock:
            self._start_locked()

    def _start_locked(self) -> None:
        if not self.running:
            self.running = True
            threading.Thread(target=self._loop, daemon=True).start()

    def _background_wanted(self) -> bool:
        return bool(get_monitor_config().get("enabled")) and self.source_key in _monitored_ids

    def remove_viewer(self) -> None:
        with self.lock:
            self.viewers = max(0, self.viewers - 1)

    def wait_next_frame(self, last_seq: int, timeout: float = 2.0) -> Tuple[Optional[bytes], int]:
        with self._cond:
            if self._frame_seq == last_seq:
                self._cond.wait(timeout=timeout)
            return self.latest_jpeg, self._frame_seq

    def _loop(self) -> None:
        cap_target, cam_id, cam_name, location = _resolve_stream_target(self.source_key)
        is_file = isinstance(cap_target, str) and not cap_target.startswith(("rtsp://", "rtsps://", "http://", "https://"))
        if is_file and not os.path.exists(cap_target):
            with self.lock:
                self.running = False
            return

        cap = cv2.VideoCapture(cap_target)
        idle_since: Optional[float] = None

        try:
            while True:
                with self.lock:
                    viewers_now = self.viewers
                    if self.viewers <= 0 and not self._background_wanted():
                        if idle_since is None:
                            idle_since = time.time()
                        elif time.time() - idle_since > 5.0:
                            self.running = False
                            break
                    else:
                        idle_since = None

                ok, frame = cap.read()
                if not ok:
                    if is_file:
                        cap.set(cv2.CAP_PROP_POS_FRAMES, 0)
                        time.sleep(0.05)
                        continue
                    break

                detections, annotated, _ = run_yolo_on_bgr(frame, conf=0.40)
                summary = summarize_detections(detections)

                if summary["threatCount"] > 0:
                    with camera_lock:
                        now_ts = time.time()
                        if now_ts - camera_last_alert.get(cam_id, 0) > alert_cooldown():
                            camera_last_alert[cam_id] = now_ts
                            threading.Thread(
                                target=persist_and_dispatch_event,
                                args=(detections, frame.copy(), annotated.copy(), cam_id, cam_name, location, "stream"),
                                daemon=True,
                            ).start()

                ret, buffer = cv2.imencode(".jpg", annotated, [int(cv2.IMWRITE_JPEG_QUALITY), 82])
                if ret:
                    jpeg_bytes = buffer.tobytes()
                    with self._cond:
                        self.latest_jpeg = jpeg_bytes
                        self._frame_seq += 1
                        self._cond.notify_all()

                if viewers_now > 0:
                    time.sleep(0.08)
                else:
                    # Không ai xem: chỉ quét thưa để đỡ tốn máy
                    interval = float(get_monitor_config().get("intervalSeconds", 2.0))
                    if is_file:
                        # Video mẫu: nhảy tới đúng thời điểm như đang phát thật
                        fps = cap.get(cv2.CAP_PROP_FPS) or 25.0
                        cap.set(cv2.CAP_PROP_POS_FRAMES, cap.get(cv2.CAP_PROP_POS_FRAMES) + int(fps * interval))
                    time.sleep(interval)
        finally:
            cap.release()
            with self._cond:
                self.running = False
                self._cond.notify_all()


_stream_workers: Dict[str, SharedStreamWorker] = {}
_workers_lock = threading.Lock()


def _get_worker(source_key: str) -> SharedStreamWorker:
    with _workers_lock:
        if source_key not in _stream_workers:
            _stream_workers[source_key] = SharedStreamWorker(source_key)
        return _stream_workers[source_key]


_monitored_ids: set = set()


def _monitor_loop() -> None:
    """Mỗi 10 giây: nếu bật giám sát liên tục thì giữ cho mọi trạm phát video được luôn được quét."""
    global _monitored_ids
    while True:
        try:
            cfg = get_monitor_config()
            with app.app_context():
                cams = Camera.query.filter_by(is_active=True).all()
                ids = {
                    c.id for c in cams
                    if (c.status or "online") != "offline" and _camera_source(c)[0] in ("rtsp", "usb", "file")
                }
            _monitored_ids = ids if cfg.get("enabled") else set()
            for cid in _monitored_ids:
                _get_worker(cid).ensure_running()
        except Exception as exc:
            print(f"⚠️ Giám sát liên tục: {exc}")
        time.sleep(10)


@app.route("/api/v1/monitor/config", methods=["GET"])
@jwt_required()
def get_monitor_settings():
    cfg = get_monitor_config(fresh=True)
    with _workers_lock:
        running = sorted(k for k, w in _stream_workers.items() if w.running)
    return jsonify({
        "enabled": bool(cfg.get("enabled")),
        "intervalSeconds": float(cfg.get("intervalSeconds", 2.0)),
        "scanning": running,
    })


@app.route("/api/v1/monitor/config", methods=["PUT"])
@jwt_required()
def save_monitor_settings():
    denied = _require_admin()
    if denied:
        return denied
    data = request.get_json() or {}
    row = db.session.get(Setting, MONITOR_SETTING_KEY)
    stored = json.loads(row.value) if row and row.value else {}
    if "enabled" in data:
        stored["enabled"] = bool(data["enabled"])
    if "intervalSeconds" in data:
        try:
            stored["intervalSeconds"] = float(min(30, max(0.5, float(data["intervalSeconds"]))))
        except (TypeError, ValueError):
            return jsonify({"error": "Khoảng quét phải là số giây"}), 400
    value = json.dumps(stored)
    if row:
        row.value = value
    else:
        db.session.add(Setting(key=MONITOR_SETTING_KEY, value=value))
    db.session.commit()
    _monitor_cache["cfg"] = None
    return get_monitor_settings()


@app.route("/stream/<path:source_key>")
def stream_video(source_key: str):
    worker = _get_worker(source_key)
    worker.add_viewer()

    def generate_frames():
        seq = 0
        try:
            while True:
                jpeg, seq = worker.wait_next_frame(seq, timeout=3.0)
                if not jpeg:
                    if not worker.running:
                        break
                    continue
                yield b"--frame\r\nContent-Type: image/jpeg\r\n\r\n" + jpeg + b"\r\n"
        finally:
            worker.remove_viewer()

    return Response(generate_frames(), mimetype="multipart/x-mixed-replace; boundary=frame")


@app.route("/api/v1/stream/snapshot/<path:source_key>", methods=["GET"])
def stream_snapshot(source_key: str):
    worker = _get_worker(source_key)
    worker.add_viewer()
    try:
        jpeg, _ = worker.wait_next_frame(0, timeout=3.5)
        if not jpeg:
            return jsonify({"error": "Không lấy được khung hình từ camera"}), 404
        return Response(jpeg, mimetype="image/jpeg")
    finally:
        worker.remove_viewer()


@app.route("/uploads/<path:filename>", methods=["GET"])
def serve_upload(filename: str):
    resp = send_from_directory(os.path.abspath(UPLOAD_FOLDER), filename, conditional=True)
    resp.headers["Access-Control-Allow-Origin"] = "*"
    resp.headers["Cross-Origin-Resource-Policy"] = "cross-origin"
    return resp


@app.route("/api/v1/garden/video/<path:filename>", methods=["GET"])
def serve_garden_video(filename: str):
    """Phát video H.264 hỗ trợ HTTP 206 Byte-Range & CORS sạch để Canvas trích xuất khung hình quét YOLO thời gian thực."""
    resp = send_from_directory(os.path.abspath(UPLOAD_FOLDER), filename, conditional=True)
    resp.headers["Access-Control-Allow-Origin"] = "*"
    resp.headers["Access-Control-Allow-Headers"] = "Range"
    resp.headers["Access-Control-Expose-Headers"] = "Content-Range, Content-Length, Accept-Ranges"
    resp.headers["Accept-Ranges"] = "bytes"
    resp.headers["Cross-Origin-Resource-Policy"] = "cross-origin"
    return resp


def _camera_source(cam: Camera) -> Tuple[str, Optional[str]]:
    """Loại nguồn của trạm: rtsp (camera IP), usb (camera gắn máy chủ) hoặc file (video mẫu trong uploads)."""
    raw = (cam.rtsp_url or "").strip()
    if raw.lower() == "iot":
        return "iot", None
    if raw.isdigit():
        return "usb", None
    if raw.startswith(("rtsp://", "rtsps://", "http://", "https://")):
        return "rtsp", None
    if raw and (Path(UPLOAD_FOLDER) / raw).is_file():
        return "file", raw
    return "missing", None


@app.route("/api/v1/garden/stations", methods=["GET"])
def list_garden_stations():
    """Danh sách trạm lấy từ bảng cameras (nguồn dữ liệu duy nhất) kèm số liệu thật từ nhật ký."""
    since = datetime.now() - timedelta(hours=24)
    stations = []
    for cam in Camera.query.filter_by(is_active=True).order_by(Camera.id).all():
        kind, video_file = _camera_source(cam)
        last = (
            DetectionEvent.query.filter_by(camera_id=cam.id)
            .order_by(DetectionEvent.timestamp.desc())
            .first()
        )
        climate = (
            DetectionEvent.query.filter(
                DetectionEvent.camera_id == cam.id, DetectionEvent.temperature.isnot(None)
            )
            .order_by(DetectionEvent.timestamp.desc())
            .first()
        )
        recent = DetectionEvent.query.filter(
            DetectionEvent.camera_id == cam.id, DetectionEvent.timestamp >= since
        ).all()
        stations.append({
            "id": cam.id,
            "name": cam.name,
            "location": cam.location or "",
            "device": cam.model or "",
            "sourceType": kind,
            "source": cam.rtsp_url or "",
            "videoUrl": f"/api/v1/garden/video/{video_file}" if video_file else None,
            "streamUrl": f"/stream/{cam.id}",
            "thumbnailUrl": f"/api/v1/cameras/{cam.id}/thumbnail",
            "status": cam.status or "online",
            "online": (cam.status or "online") != "offline" and kind != "missing",
            "streamable": kind in ("rtsp", "usb", "file"),
            "events24h": len(recent),
            "threats24h": sum(1 for e in recent if e.overall_severity in ("critical", "warning")),
            "lastEventAt": last.timestamp.isoformat() if last else None,
            "lastSeverity": last.overall_severity if last else None,
            "lastSpecies": last.dominant_species if last else None,
            "lastImage": f"/detections/{last.annotated_filename}" if last and last.annotated_filename else None,
            "temperature": climate.temperature if climate else None,
            "humidity": climate.humidity if climate else None,
        })
    return jsonify(stations)


_thumb_cache: Dict[str, bytes] = {}


@app.route("/api/v1/cameras/<cam_id>/thumbnail", methods=["GET"])
def camera_thumbnail(cam_id: str):
    """Ảnh xem trước nhẹ (không chạy YOLO): một khung hình đầu video, hoặc ảnh phát hiện gần nhất."""
    cam = db.session.get(Camera, cam_id)
    if not cam:
        return jsonify({"error": "Không tìm thấy trạm"}), 404
    if cam_id in _thumb_cache:
        return Response(_thumb_cache[cam_id], mimetype="image/jpeg", headers={"Cache-Control": "max-age=300"})
    kind, video_file = _camera_source(cam)
    jpeg: Optional[bytes] = None
    if kind == "file" and video_file:
        cap = cv2.VideoCapture(os.path.join(UPLOAD_FOLDER, video_file))
        try:
            total = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
            if total > 30:
                cap.set(cv2.CAP_PROP_POS_FRAMES, min(total // 3, 300))
            ok, frame = cap.read()
            if ok:
                h, w = frame.shape[:2]
                if w > 640:
                    frame = cv2.resize(frame, (640, int(h * 640 / w)))
                ret, buf = cv2.imencode(".jpg", frame, [int(cv2.IMWRITE_JPEG_QUALITY), 80])
                if ret:
                    jpeg = buf.tobytes()
        finally:
            cap.release()
    if jpeg is None:
        last = (
            DetectionEvent.query.filter_by(camera_id=cam_id)
            .order_by(DetectionEvent.timestamp.desc())
            .first()
        )
        if last and last.annotated_filename:
            path = os.path.join(DETECTION_FOLDER, last.annotated_filename)
            if os.path.isfile(path):
                with open(path, "rb") as fh:
                    jpeg = fh.read()
    if jpeg is None:
        return jsonify({"error": "Chưa có ảnh xem trước"}), 404
    _thumb_cache[cam_id] = jpeg
    return Response(jpeg, mimetype="image/jpeg", headers={"Cache-Control": "max-age=300"})


# ─── CÀI ĐẶT THÔNG BÁO (CHỈ ADMIN) ────────────────────────────────────────────
def _mask_token(token: str) -> str:
    return f"••••{token[-4:]}" if token else ""


@app.route("/api/v1/notify/config", methods=["GET"])
@jwt_required()
def get_notify_settings():
    cfg = get_notify_config(fresh=True)
    with _sub_lock:
        listeners = len(_subscribers)
    return jsonify({
        "telegramEnabled": bool(cfg.get("telegramEnabled")),
        "telegramChatId": cfg.get("telegramChatId", ""),
        "telegramTokenMasked": _mask_token(cfg.get("telegramToken", "")),
        "hasTelegramToken": bool(cfg.get("telegramToken")),
        "tokenSource": cfg.get("tokenSource"),
        "minSeverity": cfg.get("minSeverity", "warning"),
        "cooldownSeconds": int(cfg.get("cooldownSeconds", 30)),
        "lastTelegram": _last_telegram,
        "liveListeners": listeners,
    })


@app.route("/api/v1/notify/config", methods=["PUT"])
@jwt_required()
def save_notify_settings():
    if get_jwt().get("role") != "admin":
        return jsonify({"error": "Chỉ quản trị viên được đổi cài đặt thông báo"}), 403
    data = request.get_json() or {}
    row = db.session.get(Setting, NOTIFY_SETTING_KEY)
    stored = json.loads(row.value) if row and row.value else {}
    if "telegramEnabled" in data:
        stored["telegramEnabled"] = bool(data["telegramEnabled"])
    if "telegramChatId" in data:
        stored["telegramChatId"] = str(data["telegramChatId"]).strip()
    if data.get("clearTelegramToken"):
        stored["telegramToken"] = ""
    elif str(data.get("telegramToken") or "").strip():
        stored["telegramToken"] = str(data["telegramToken"]).strip()
    if data.get("minSeverity") in ("warning", "critical"):
        stored["minSeverity"] = data["minSeverity"]
    if "cooldownSeconds" in data:
        try:
            stored["cooldownSeconds"] = int(min(3600, max(5, int(data["cooldownSeconds"]))))
        except (TypeError, ValueError):
            return jsonify({"error": "Thời gian chờ phải là số giây"}), 400
    value = json.dumps(stored, ensure_ascii=False)
    if row:
        row.value = value
    else:
        db.session.add(Setting(key=NOTIFY_SETTING_KEY, value=value))
    db.session.commit()
    _notify_cache["cfg"] = None
    return get_notify_settings()


@app.route("/api/v1/notify/test", methods=["POST"])
@jwt_required()
def test_notify():
    _notify_cache["cfg"] = None
    ok, err = _telegram_call(
        "sendMessage",
        {"text": "HornetAI: tin nhắn thử. Nếu bạn đọc được dòng này, cảnh báo ong bắp cày sẽ được gửi về đây."},
    )
    _record_telegram(ok, err)
    if not ok:
        return jsonify({"ok": False, "error": err}), 400
    return jsonify({"ok": True})


@app.route("/detections/<path:filename>", methods=["GET"])
def serve_detection_image(filename: str):
    resp = send_from_directory(os.path.abspath(DETECTION_FOLDER), filename, conditional=True)
    resp.headers["Access-Control-Allow-Origin"] = "*"
    return resp


# ═══════════════════════════════════════════════════════════════════════════════
# GEMINI AI ASSISTANT (ENRICHED WITH 7-SPECIES CATALOG + LOCAL EXPERT FALLBACK)
# ═══════════════════════════════════════════════════════════════════════════════

GEMINI_API_KEY = os.environ.get("GEMINI_API_KEY", "")
GEMINI_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent"


def _build_system_prompt() -> str:
    catalog_lines = [
        f"- {sp['scientificName']} ({sp['commonName']}): Mức rủi ro {sp['risk']}, giải pháp: {sp['solution']}"
        for sp in get_enriched_species_catalog()
    ]
    return (
        "Bạn là chuyên gia AI của hệ thống HornetAI v2.0 — nền tảng thị giác máy tính (YOLO) & IoT bảo vệ đàn ong mật "
        "trước các loài ong bắp cày xâm lấn.\n\n"
        "Danh mục các loài hệ thống hỗ trợ:\n"
        + "\n".join(catalog_lines)
        + "\n\nTrả lời bằng tiếng Việt, chính xác, súc tích, đi thẳng vào giải pháp thực tế cho người nuôi ong."
    )


def _local_expert_fallback(message: str, recent_context: str) -> str:
    q = message.lower()
    for sp in get_enriched_species_catalog():
        aliases = [sp["key"].lower(), sp["scientificName"].lower(), *[a.lower() for a in sp.get("aliases", [])]]
        if any(al in q for al in aliases):
            return (
                f"**{sp['commonName']}** (*{sp['scientificName']}*)\n"
                f"- **Phân nhóm & Rủi ro**: `{sp['risk']}` ({'Có lợi / An toàn' if sp.get('isBeneficial') else 'Mối đe dọa cần giám sát'})\n"
                f"- **Đặc điểm nhận dạng**: {sp['identification']}\n"
                f"- **Tập tính**: {sp['behavior']}\n"
                f"- **Khuyến nghị xử lý**: {sp['solution']}"
            )
    return (
        "Dựa trên dữ liệu giám sát nội bộ HornetAI:\n"
        f"{recent_context}\n\n"
        "**Khuyến nghị vận hành chuẩn:**\n"
        "1. Duy trì lưới chắn cửa tổ **5.0–5.5 mm** để ngăn *Vespa velutina* và *Vespa mandarinia* xâm nhập thùng ong.\n"
        "2. Đặt bẫy chọn lọc cách trại ong **15–50 m** và kiểm tra cảnh báo mức `CRITICAL` trên trang Live Detection.\n"
        "3. Không bật sóng âm xua đuổi liên tục khi chỉ ghi nhận *Apis mellifera* (ong mật nhà) hoạt động."
    )


@app.route("/api/v1/ai/chat", methods=["POST"])
@jwt_required(optional=True)
def ai_chat():
    data = request.get_json() or {}
    message = (data.get("message") or "").strip()
    history = data.get("history") or []

    if not message:
        return jsonify({"success": False, "error": "Vui lòng nhập câu hỏi"}), 400

    recent_events = DetectionEvent.query.order_by(DetectionEvent.timestamp.desc()).limit(6).all()
    recent_context = (
        "\n".join(
            f"- [{e.timestamp.strftime('%d/%m %H:%M')}] {e.camera_name}: {e.count} cá thể {e.dominant_species} ({e.overall_severity})"
            for e in recent_events
        )
        if recent_events
        else "Chưa ghi nhận cảnh báo bất thường gần đây."
    )

    if not GEMINI_API_KEY:
        return jsonify({
            "success": True,
            "response": _local_expert_fallback(message, recent_context),
            "mode": "local_expert",
        })

    if len(history) > 20:
        history = history[-20:]

    contents = [*history, {"role": "user", "parts": [{"text": f"{message}\n\n[Ngữ cảnh trại ong hiện tại]:\n{recent_context}"}]}]
    payload = {
        "system_instruction": {"parts": [{"text": _build_system_prompt()}]},
        "contents": contents,
        "generationConfig": {"maxOutputTokens": 1024, "temperature": 0.4},
    }

    try:
        resp = req.post(f"{GEMINI_URL}?key={GEMINI_API_KEY}", json=payload, timeout=25)
        if resp.status_code == 429:
            time.sleep(2)
            resp = req.post(f"{GEMINI_URL}?key={GEMINI_API_KEY}", json=payload, timeout=25)
        resp.raise_for_status()
        result = resp.json()
        reply = result["candidates"][0]["content"]["parts"][0]["text"]
        return jsonify({"success": True, "response": reply, "mode": "gemini"})
    except Exception:
        return jsonify({
            "success": True,
            "response": _local_expert_fallback(message, recent_context),
            "mode": "local_expert_fallback",
        })


@app.route("/api/v1/ai/context", methods=["GET"])
@jwt_required(optional=True)
def get_detection_context():
    limit = request.args.get("limit", 10, type=int)
    events = DetectionEvent.query.order_by(DetectionEvent.timestamp.desc()).limit(limit).all()
    if not events:
        return jsonify({"context": "Chưa có phát hiện nào.", "count": 0})

    lines = [
        f"- [{e.timestamp.strftime('%d/%m %H:%M')}] {e.camera_name}: {e.count} {e.dominant_species} (mức độ: {e.overall_severity})"
        for e in events
    ]
    return jsonify({"context": "Phát hiện gần đây:\n" + "\n".join(lines), "count": len(events)})


# Khởi tạo DB ngay khi module được nạp (hỗ trợ cả `python app.py` lẫn `flask run` / WSGI)
init_db()

# Luồng giám sát liên tục (chỉ quét khi đã bật trong trang Quản trị → Camera vườn)
threading.Thread(target=_monitor_loop, daemon=True, name="hornet-monitor").start()

if __name__ == "__main__":
    app.run(host="0.0.0.0", debug=False, port=5000, threaded=True)
