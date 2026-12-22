export const NICKNAME_RE = /^[\p{L}\p{N}_-]{3,24}$/u;
export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PASSWORD_MIN = 8;
export const BIO_MAX = 160;

export function validateNickname(value: string): string | undefined {
  const v = value.trim();
  if (!v) return "Введите никнейм.";
  if (!NICKNAME_RE.test(v)) return "Никнейм: от 3 до 24 символов — буквы, цифры, «_» и «-», без пробелов.";
  return undefined;
}

export function validateEmail(value: string): string | undefined {
  const v = value.trim();
  if (!v) return "Введите email.";
  if (!EMAIL_RE.test(v)) return "Проверьте email: он должен выглядеть как name@example.com.";
  return undefined;
}

export function validateNewPassword(value: string): string | undefined {
  if (!value) return "Придумайте пароль.";
  if (value.length < PASSWORD_MIN) return `Пароль должен быть не короче ${PASSWORD_MIN} символов.`;
  return undefined;
}

export function validateConfirm(password: string, confirm: string): string | undefined {
  if (!confirm) return "Повторите пароль.";
  if (confirm !== password) return "Пароли не совпадают.";
  return undefined;
}

export function validateLoginPassword(value: string): string | undefined {
  return value ? undefined : "Введите пароль.";
}

export function validateBio(value: string): string | undefined {
  return value.length > BIO_MAX ? `Описание не длиннее ${BIO_MAX} символов.` : undefined;
}
