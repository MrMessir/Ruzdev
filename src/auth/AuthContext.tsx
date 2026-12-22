import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { authService } from "./authService";
import { readItem, writeItem } from "../lib/storage";
import type {
  ActivityItem,
  LoginInput,
  Profile,
  ProfilePatch,
  ProfileSettings,
  RegisterInput,
} from "../types";
import { isProgrammingLanguage, type ProgrammingLanguage } from "../game/languages";

function readPreferredLanguage(): ProgrammingLanguage {
  const stored = readItem("ruzdev_language");
  return isProgrammingLanguage(stored) ? stored : "javascript";
}

interface AuthValue {
  status: "loading" | "ready" | "error";
  error: string | null;
  user: Profile | null;
  activity: ActivityItem[];
  register: (input: RegisterInput) => Promise<Profile>;
  login: (input: LoginInput) => Promise<Profile>;
  logout: () => Promise<void>;
  updateProfile: (patch: ProfilePatch) => Promise<Profile>;
  updateSettings: (patch: Partial<ProfileSettings>) => Promise<Profile>;
  preferredLanguage: ProgrammingLanguage;
  setPreferredLanguage: (language: ProgrammingLanguage) => Promise<void>;
  deleteAccount: () => Promise<void>;
}

const AuthContext = createContext<AuthValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<Profile | null>(null);
  const [activity, setActivity] = useState<ActivityItem[]>([]);
  const [preferredLanguage, setPreferredLanguageState] = useState<ProgrammingLanguage>(readPreferredLanguage);

  useEffect(() => {
    let cancelled = false;
    let failed = false;
    (async () => {
      try {
        const profile = await authService.getSession();
        const items = profile ? await authService.getActivity() : [];
        if (cancelled) return;
        setUser(profile);
        setActivity(items);
        if (profile) {
          setPreferredLanguageState(profile.settings.preferredLanguage);
          writeItem("ruzdev_language", profile.settings.preferredLanguage);
        }
      } catch (reason) {
        failed = true;
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : "Не удалось подключиться к серверу.");
        }
      } finally {
        if (!cancelled) setStatus(failed ? "error" : "ready");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const apply = useCallback(async (profile: Profile) => {
    const items = await authService.getActivity();
    setUser(profile);
    setActivity(items);
    setPreferredLanguageState(profile.settings.preferredLanguage);
    writeItem("ruzdev_language", profile.settings.preferredLanguage);
    return profile;
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      status,
      error,
      user,
      activity,
      preferredLanguage,
      setPreferredLanguage: async (language) => {
        if (user) {
          const profile = await authService.updateSettings({ preferredLanguage: language });
          setUser(profile);
        }
        writeItem("ruzdev_language", language);
        setPreferredLanguageState(language);
      },
      register: async (input) => apply(await authService.register({ ...input, preferredLanguage })),
      login: async (input) => apply(await authService.login(input)),
      logout: async () => {
        await authService.logout();
        setUser(null);
        setActivity([]);
      },
      updateProfile: async (patch) => {
        if (!user) throw new Error("Нет активного профиля.");
        return apply(await authService.updateProfile(patch));
      },
      updateSettings: async (patch) => {
        if (!user) throw new Error("Нет активного профиля.");
        return apply(await authService.updateSettings(patch));
      },
      deleteAccount: async () => {
        if (!user) return;
        await authService.deleteAccount();
        setUser(null);
        setActivity([]);
      },
    }),
    [status, error, user, activity, preferredLanguage, apply],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth нужно вызывать внутри <AuthProvider>.");
  return ctx;
}
