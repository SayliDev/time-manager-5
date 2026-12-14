export const MIN_PASSWORD_LENGTH = 8;
export const MAX_PASSWORD_BYTES = 72;

const textEncoder = new TextEncoder();

export function validateNewPassword(password: string): string | null {
  if (!password) {
    return 'Veuillez renseigner un mot de passe.';
  }

  if (password.length < MIN_PASSWORD_LENGTH) {
    return `Le mot de passe doit contenir au moins ${MIN_PASSWORD_LENGTH} caractères.`;
  }

  if (!/\p{L}/u.test(password) || !/\d/.test(password)) {
    return 'Le mot de passe doit contenir au moins une lettre et un chiffre.';
  }

  if (textEncoder.encode(password).length > MAX_PASSWORD_BYTES) {
    return `Le mot de passe ne doit pas dépasser ${MAX_PASSWORD_BYTES} octets.`;
  }

  return null;
}

export function validatePasswordConfirmation(
  password: string,
  confirmation: string,
): string | null {
  if (!confirmation) {
    return 'Veuillez confirmer votre mot de passe.';
  }

  if (confirmation !== password) {
    return 'Les deux mots de passe ne correspondent pas.';
  }

  return null;
}
