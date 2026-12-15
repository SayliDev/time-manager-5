from fastapi import APIRouter, Depends, HTTPException, status

from app.dependencies import get_current_user
from app.models.users import ForgotPasswordRequest, ResetPasswordRequest
from app.services.email_service import build_reset_url, send_password_reset_email
from app.services.password_reset_service import create_reset_token, request_password_reset, reset_password
from app.services.users_service import get_user_by_email
from core.security import create_access_token

router = APIRouter(prefix="/api", tags=["auth"])

FORGOT_PASSWORD_MESSAGE = (
    "Si un compte existe pour cette adresse, "
    "un email de réinitialisation vient d'être envoyé."
)


@router.post("/forgot-password")
@router.post("/auth/forgot-password")
def forgot_password_endpoint(payload: ForgotPasswordRequest):
    user = get_user_by_email(email=payload.email)
    if user is not None and user.get("desactive_at") is None:
        token = create_reset_token(user_id=user["id_user"])
        send_password_reset_email(
            to_email=user["email"],
            first_name=user["first_name"],
            reset_url=build_reset_url(token),
        )

    return {"message": FORGOT_PASSWORD_MESSAGE}


@router.post("/me/password-reset", status_code=202)
def request_reset(current_user: dict = Depends(get_current_user)):
    try:
        request_password_reset(user=current_user)
    except RuntimeError as error:
        raise HTTPException(status_code=503, detail=str(error)) from error
    return {"message": "Un lien de réinitialisation a été envoyé à votre adresse email."}


@router.post("/auth/reset-password")
def reset_password_endpoint(payload: ResetPasswordRequest):
    user = reset_password(token=payload.token, new_password=payload.new_password)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Lien invalide ou expiré",
        )

    # Meme contenu que le token du login : l'employe est connecte apres activation.
    access_token = create_access_token(
        {
            "id": str(user["id_user"]),
            "sub": str(user["id_user"]),
            "email": user["email"],
            "role": user["role"],
        }
    )
    return {
        "message": "Mot de passe défini. Vous êtes connecté.",
        "access_token": access_token,
        "token_type": "bearer",
    }
