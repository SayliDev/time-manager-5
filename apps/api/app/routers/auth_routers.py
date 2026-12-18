from fastapi import APIRouter, HTTPException, status, Depends
from fastapi.security import OAuth2PasswordRequestForm

from core.passwords import verify_password
from core.security import create_access_token
from core.logging import logger
from app.dependencies import get_authenticated_user
from app.services.password_expiry import is_password_expired
from app.services.password_reset_service import create_reset_token
from app.services.users_service import (
    get_password_hash_by_id,
    get_user_by_email,
)

router = APIRouter(
    prefix="/api/auth",
    tags=["Authentication"],
)


@router.post("/login")
def login(
    form_data: OAuth2PasswordRequestForm = Depends(),
):  

    if not form_data.username or not form_data.password:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Nom d'utilisateur et mot de passe requis",
        )
    
    
    user = get_user_by_email(email=form_data.username)
    logger.info(
        "Login attempt for username=%s, user_found=%s",
        form_data.username,
        user is not None,
    )

    if not user or user["desactive_at"] is not None:
        logger.warning(
            "Login rejected for username=%s: user unavailable",
            form_data.username,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Identifiants invalides",
        )

    if not verify_password(
        form_data.password,
        get_password_hash_by_id(user_id=user["id_user"]),
    ):
        logger.warning(
            "Login rejected for username=%s: invalid password",
            form_data.username,
        )
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Identifiants invalides",
        )

    if is_password_expired(user.get("password_set_at"), role=user.get("role")):
        logger.info("Login rejected for username=%s: password expired", form_data.username)
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail={
                "code": "password_expired",
                "reset_token": create_reset_token(user_id=user["id_user"]),
            },
        )

    access_token = create_access_token(
        {
            "sub": str(user["id_user"]),
            "email": user["email"],
        }
    )
    logger.info("Login succeeded for username=%s", form_data.username)

    return {
        "access_token": access_token,
        "token_type": "bearer",
    }


@router.post("/expired-password")
def expired_password(user: dict = Depends(get_authenticated_user)):
    """Donne un lien de réinitialisation quand le mot de passe est trop ancien."""
    if not is_password_expired(user.get("password_set_at"), role=user.get("role")):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mot de passe encore valide",
        )
    return {"reset_token": create_reset_token(user_id=user["id_user"])}