"""Comptes dont un manager ou un administrateur peut valider les demandes."""

from datetime import date

from fastapi import HTTPException

from app.repositories.time_repository import load_scope


def managed_user_ids(manager: dict, day: date) -> list[int]:
    """Comptes du périmètre, sans le manager lui-même."""
    if manager["role"] not in {"admin", "manager"}:
        raise HTTPException(403, "Droits insuffisants.")
    scope = load_scope(manager, day)
    return [
        user["id_user"]
        for user in scope["users"]
        if user["id_user"] != manager["id_user"]
    ]


def assert_can_validate(manager: dict, target_user_id: int, day: date) -> None:
    """Refuse une validation hors périmètre ou sur sa propre demande."""
    if target_user_id == manager["id_user"]:
        raise HTTPException(403, "Vous ne pouvez pas valider votre propre demande.")
    if target_user_id not in managed_user_ids(manager, day):
        raise HTTPException(403, "Vous ne pouvez pas valider cette demande.")
