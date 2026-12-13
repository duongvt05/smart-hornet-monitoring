import json
from datetime import datetime
from flask_sqlalchemy import SQLAlchemy
from flask_bcrypt import Bcrypt

db = SQLAlchemy()
bcrypt = Bcrypt()


# ─── MODEL: USER ─────────────────────────────────────────────────────────────
class User(db.Model):
    __tablename__ = "users"

    id         = db.Column(db.Integer, primary_key=True)
    username   = db.Column(db.String(80), unique=True, nullable=False)
    password   = db.Column(db.String(200), nullable=False)
    full_name  = db.Column(db.String(120), nullable=False)
    role       = db.Column(db.String(20), default="worker")  # admin | worker
    age        = db.Column(db.Integer, default=25)
    avatar_url = db.Column(db.String(300), nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    is_active  = db.Column(db.Boolean, default=True)

    def set_password(self, raw_password: str) -> None:
        self.password = bcrypt.generate_password_hash(raw_password).decode("utf-8")

    def check_password(self, raw_password: str) -> bool:
        return bcrypt.check_password_hash(self.password, raw_password)

    def to_dict(self) -> dict:
        return {
            "id":         self.id,
            "username":   self.username,
            "full_name":  self.full_name,
            "name":       self.full_name,
            "role":       self.role,
            "age":        self.age if self.age is not None else 25,
            "avatar_url": self.avatar_url,
            "avatar":     self.avatar_url,
            "photo_url":  self.avatar_url,
            "created_at": self.created_at.isoformat() if self.created_at else datetime.utcnow().isoformat(),
            "is_active":  self.is_active,
        }


# ─── MODEL: DETECTION EVENT ──────────────────────────────────────────────────
class DetectionEvent(db.Model):
    __tablename__ = "detection_events"

    id                 = db.Column(db.String(36), primary_key=True)
    timestamp          = db.Column(db.DateTime, default=datetime.utcnow, index=True)
    source             = db.Column(db.String(30))  # image | stream | webcam | iot
    filename           = db.Column(db.String(200))
    annotated_filename = db.Column(db.String(200), nullable=True)
    count              = db.Column(db.Integer, default=0)
    overall_severity   = db.Column(db.String(20))  # critical | warning | info | safe
    dominant_species   = db.Column(db.String(100))
    camera_id          = db.Column(db.String(100))
    camera_name        = db.Column(db.String(200))
    location           = db.Column(db.String(200))
    temperature        = db.Column(db.Float, nullable=True)
    humidity           = db.Column(db.Float, nullable=True)
    detections_json    = db.Column(db.Text)

    def to_dict(self) -> dict:
        thumb = f"/uploads/{self.filename}" if self.filename else None
        annotated = (
            f"/detections/{self.annotated_filename}"
            if self.annotated_filename
            else thumb
        )
        return {
            "id":              self.id,
            "timestamp":       self.timestamp.isoformat() if self.timestamp else datetime.utcnow().isoformat(),
            "source":          self.source,
            "filename":        self.filename,
            "annotatedFilename": self.annotated_filename,
            "count":           self.count,
            "overallSeverity": self.overall_severity or "info",
            "dominantSpecies": self.dominant_species,
            "cameraId":        self.camera_id,
            "cameraName":      self.camera_name,
            "location":        self.location,
            "temperature":     self.temperature,
            "humidity":        self.humidity,
            "detections":      json.loads(self.detections_json or "[]"),
            "thumbnail":       thumb,
            "annotatedUrl":    annotated,
        }


# ─── MODEL: CAMERA ───────────────────────────────────────────────────────────
class Camera(db.Model):
    __tablename__ = "cameras"

    id           = db.Column(db.String(100), primary_key=True)
    name         = db.Column(db.String(200), nullable=False)
    location     = db.Column(db.String(200))
    rtsp_url     = db.Column(db.String(500))
    status       = db.Column(db.String(20), default="online")
    model        = db.Column(db.String(100), default="HornetCam AI Node")
    filters_json = db.Column(db.Text, default="[]")
    created_at   = db.Column(db.DateTime, default=datetime.utcnow)
    is_active    = db.Column(db.Boolean, default=True)

    def get_filters(self) -> list:
        try:
            data = json.loads(self.filters_json or "[]")
            return data if isinstance(data, list) else []
        except Exception:
            return []

    def to_dict(self) -> dict:
        raw_url = (self.rtsp_url or "").strip()
        if raw_url.startswith(("http://", "https://")) and "/stream/" in raw_url:
            stream_path = raw_url
        else:
            stream_path = f"/stream/{self.id}"
        return {
            "id":         self.id,
            "name":       self.name,
            "location":   self.location or "Khu vực trại ong",
            "rtsp_url":   raw_url,
            "stream_url": stream_path,
            "status":     self.status or "online",
            "model":      self.model or "HornetCam AI Node",
            "filters":    self.get_filters(),
            "created_at": self.created_at.isoformat() if self.created_at else datetime.utcnow().isoformat(),
            "is_active":  self.is_active,
        }


# ─── MODEL: AUTOMATION RULE ──────────────────────────────────────────────────
class AutomationRule(db.Model):
    __tablename__ = "automation_rules"

    id             = db.Column(db.String(64), primary_key=True)
    name           = db.Column(db.String(200), nullable=False)
    camera_id      = db.Column(db.String(100), nullable=True)
    camera_name    = db.Column(db.String(200), nullable=True)
    event          = db.Column(db.String(80), nullable=False)
    condition_json = db.Column(db.Text, default="{}")
    action         = db.Column(db.String(80), nullable=False)
    enabled        = db.Column(db.Boolean, default=True)
    schedule       = db.Column(db.String(40), default="always")
    days_json      = db.Column(db.Text, default="[]")
    created_at     = db.Column(db.DateTime, default=datetime.utcnow)

    def to_dict(self) -> dict:
        try:
            cond = json.loads(self.condition_json or "{}")
        except Exception:
            cond = {"type": "general", "data": {"description": ""}}
        try:
            days = json.loads(self.days_json or "[]")
        except Exception:
            days = []
        return {
            "id":         self.id,
            "name":       self.name,
            "cameraId":   self.camera_id,
            "cameraName": self.camera_name,
            "event":      self.event,
            "condition":  cond,
            "action":     self.action,
            "enabled":    bool(self.enabled),
            "schedule":   self.schedule or "always",
            "days":       days,
        }


# ─── MODEL: SETTINGS ─────────────────────────────────────────────────────────
class Setting(db.Model):
    __tablename__ = "settings"

    key        = db.Column(db.String(100), primary_key=True)
    value      = db.Column(db.Text)
    updated_at = db.Column(db.DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
