"""Collect corrections for review; serving requests must never mutate models.

Retraining requires a curated dataset, fixed class mapping, evaluation and
validated model publication. Feedback cannot start background training.
"""
from pathlib import Path

MODEL_PATH = Path(__file__).parent / "plant_disease_model.h5"
FINE_TUNE_THRESHOLD = 50  # Review milestone, not a training trigger.


class ActiveLearningEngine:
    def get_status(self, db) -> dict:
        pending = db.pending_correction_count()
        return {
            "pending_corrections": pending,
            "fine_tune_threshold": FINE_TUNE_THRESHOLD,
            "review_ready": pending >= FINE_TUNE_THRESHOLD,
            "fine_tune_ready": False,
            "automatic_training_enabled": False,
            "is_fine_tuning": False,
            "model_exists_local": MODEL_PATH.exists(),
            "message": "Corrections require review and a separate validated training run.",
        }

    def maybe_trigger_finetune(self, db) -> str:
        """Compatibility entry point: report queue status without training."""
        pending = db.pending_correction_count()
        return f"Feedback saved. {pending} corrections awaiting review. Automatic retraining is disabled."


active_learner = ActiveLearningEngine()
