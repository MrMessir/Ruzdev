import { AuthError } from "../types";
import type { ActivityItem, LoginInput, Profile, ProfilePatch, ProfileSettings, RegisterInput } from "../types";
import { ApiError, apiRequest } from "../lib/api";

export interface AuthService {
  getSession(): Promise<Profile | null>;
  register(input: RegisterInput): Promise<Profile>;
  login(input: LoginInput): Promise<Profile>;
  logout(): Promise<void>;
  updateProfile(patch: ProfilePatch): Promise<Profile>;
  updateSettings(patch: Partial<ProfileSettings>): Promise<Profile>;
  deleteAccount(): Promise<void>;
  getActivity(): Promise<ActivityItem[]>;
}

async function authRequest<T>(path: string, options?: { method?: string; body?: unknown }): Promise<T> {
  try {
    return await apiRequest<T>(path, options);
  } catch (error) {
    if (error instanceof ApiError) throw new AuthError(error.message, error.field ?? "form");
    throw error;
  }
}

export const authService: AuthService = {
  getSession: () => authRequest<Profile | null>("/auth/session"),
  register: (input) => authRequest<Profile>("/auth/register", { method: "POST", body: input }),
  login: (input) => authRequest<Profile>("/auth/login", { method: "POST", body: input }),
  logout: async () => {
    await authRequest<{ ok: true }>("/auth/logout", { method: "POST" });
  },
  updateProfile: (patch) => authRequest<Profile>("/auth/profile", { method: "PATCH", body: patch }),
  updateSettings: (patch) => authRequest<Profile>("/auth/settings", { method: "PATCH", body: patch }),
  deleteAccount: async () => {
    await authRequest<{ ok: true }>("/auth/account", { method: "DELETE" });
  },
  getActivity: () => authRequest<ActivityItem[]>("/auth/activity"),
};
