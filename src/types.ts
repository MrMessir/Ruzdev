import type { ProgrammingLanguage } from "./game/languages";

export interface ProfileSettings {
  /** Показывать блок «Первые шаги» на главном экране. */
  showFirstSteps: boolean;
  preferredLanguage: ProgrammingLanguage;
}

/**
 * Публичные данные профиля. Пароль и токен сессии сюда не входят.
 */
export interface Profile {
  id: string;
  nickname: string;
  email: string;
  bio: string;
  createdAt: string; // ISO
  settings: ProfileSettings;
}

export type ActivityKind = "profile_created" | "signed_in" | "profile_updated" | "settings_updated";

export interface ActivityItem {
  id: string;
  kind: ActivityKind;
  at: string; // ISO
}

export interface RegisterInput {
  nickname: string;
  email: string;
  password: string;
  preferredLanguage?: ProgrammingLanguage;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface ProfilePatch {
  nickname?: string;
  bio?: string;
}

export type AuthField = "nickname" | "email" | "password" | "form";

export class AuthError extends Error {
  readonly field: AuthField;
  constructor(message: string, field: AuthField = "form") {
    super(message);
    this.name = "AuthError";
    this.field = field;
  }
}
