from datetime import datetime, timezone
from unittest.mock import patch

import pytest
from fastapi.testclient import TestClient

from app.main import app

client = TestClient(app)

URL = "/api/auth/forgot-password"
EXPECTED_MESSAGE = (
    "Si un compte existe pour cette adresse, "
    "un email de réinitialisation vient d'être envoyé."
)
GET_USER = "app.routers.password_reset.get_user_by_email"
TOKEN_REPO_CREATE = "app.services.password_reset_service.repository.create"
SMTP_CLASS = "app.services.email_service.smtplib.SMTP"

ACTIVE_USER = {
    "id_user": 42,
    "first_name": "Marie",
    "last_name": "Dupont",
    "email": "marie.dupont@example.com",
    "role": "employe",
    "phone": None,
    "creat_at": datetime(2026, 9, 1, tzinfo=timezone.utc),
    "desactive_at": None,
}

DEACTIVATED_USER = {
    **ACTIVE_USER,
    "desactive_at": datetime(2026, 10, 1, tzinfo=timezone.utc),
}


@pytest.mark.parametrize("url", [URL, "/api/forgot-password"])
def test_forgot_password_active_user_sends_reset_email(monkeypatch, url):
    monkeypatch.setenv("FRONTEND_URL", "https://tm.example.com")

    with (
        patch(GET_USER, return_value=ACTIVE_USER) as mocked_get_user,
        patch(TOKEN_REPO_CREATE) as mocked_create_token,
        patch(SMTP_CLASS) as smtp_class,
    ):
        smtp = smtp_class.return_value.__enter__.return_value
        response = client.post(url, json={"email": "Marie.Dupont@Example.com"})

    assert response.status_code == 200
    assert response.json() == {"message": EXPECTED_MESSAGE}
    mocked_get_user.assert_called_once_with(email="marie.dupont@example.com")
    mocked_create_token.assert_called_once()
    smtp.send_message.assert_called_once()

    message = smtp.send_message.call_args.args[0]
    assert message["To"] == "marie.dupont@example.com"
    assert message["Subject"] == "Réinitialisation de votre mot de passe Time Manager"
    body = message.get_content()
    assert "https://tm.example.com/reset-password?token=" in body
    assert "24 heures" in body
    assert "une seule fois" in body
    assert "ignorez cet email" in body.lower()


def test_forgot_password_unknown_email_returns_same_200_without_email():
    with (
        patch(GET_USER, return_value=None),
        patch(TOKEN_REPO_CREATE) as mocked_create_token,
        patch(SMTP_CLASS) as smtp_class,
    ):
        response = client.post(URL, json={"email": "inconnu@example.com"})

    assert response.status_code == 200
    assert response.json() == {"message": EXPECTED_MESSAGE}
    mocked_create_token.assert_not_called()
    smtp_class.assert_not_called()


def test_forgot_password_deactivated_user_returns_same_200_without_email():
    with (
        patch(GET_USER, return_value=DEACTIVATED_USER),
        patch(TOKEN_REPO_CREATE) as mocked_create_token,
        patch(SMTP_CLASS) as smtp_class,
    ):
        response = client.post(URL, json={"email": ACTIVE_USER["email"]})

    assert response.status_code == 200
    assert response.json() == {"message": EXPECTED_MESSAGE}
    mocked_create_token.assert_not_called()
    smtp_class.assert_not_called()


def test_forgot_password_smtp_failure_still_returns_200(monkeypatch, caplog):
    monkeypatch.setenv("FRONTEND_URL", "https://tm.example.com")

    with (
        patch(GET_USER, return_value=ACTIVE_USER),
        patch(TOKEN_REPO_CREATE),
        patch(SMTP_CLASS, side_effect=ConnectionRefusedError),
    ):
        response = client.post(URL, json={"email": ACTIVE_USER["email"]})

    assert response.status_code == 200
    assert response.json() == {"message": EXPECTED_MESSAGE}
    assert ACTIVE_USER["email"] not in caplog.text
    assert "/reset-password?token=" not in caplog.text


def test_forgot_password_invalid_email_returns_422():
    with patch(GET_USER) as mocked_get_user:
        response = client.post(URL, json={"email": "pas-un-email"})

    assert response.status_code == 422
    mocked_get_user.assert_not_called()
