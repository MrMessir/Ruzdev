import { lazy, Suspense, type ReactNode } from "react";
import { AuthProvider, useAuth } from "./auth/AuthContext";
import { FullScreenLoader } from "./components/ui";
import { AppShell } from "./layouts/AppShell";
import { Navigate, Router, safeNext, useLocation } from "./lib/router";
import { GameProvider, useGame } from "./game/GameContext";
import { freelancePage } from "./pages/ComingSoon";
import Contests from "./pages/Contests";
import Dashboard from "./pages/Dashboard";
import Landing from "./pages/Landing";
import Login from "./pages/Login";
import Practice from "./pages/Practice";
import NotFound from "./pages/NotFound";
import Profile from "./pages/Profile";
import Register from "./pages/Register";

const TaskPage = lazy(() => import("./pages/Task"));

/** Защищённая страница: без входа перенаправляет на /login. */
function Protected({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  const { pathname, search, hash } = useLocation();
  if (status === "loading") return <FullScreenLoader />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(pathname + search + hash)}`} />;
  return <AppShell>{children}</AppShell>;
}

/** Страницы входа и регистрации недоступны уже вошедшему пользователю. */
function GuestOnly({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  const { search } = useLocation();
  if (status === "loading") return <FullScreenLoader />;
  if (user) return <Navigate to={safeNext(new URLSearchParams(search).get("next"))} />;
  return <>{children}</>;
}

function Routes() {
  const { status, error } = useAuth();
  const { error: progressError } = useGame();
  const { pathname } = useLocation();
  if (status === "error" || progressError) {
    const message = error ?? progressError;
    return (
      <main className="flex min-h-dvh items-center justify-center p-6">
        <section className="max-w-lg border border-line bg-graphite p-6">
          <p className="text-xs font-semibold uppercase tracking-[.14em] text-lime-active">RUZDEV / Подключение</p>
          <h1 className="heading mt-3 text-xl text-bone">Сервер временно недоступен</h1>
          <p role="alert" className="mt-3 text-sm leading-relaxed text-mist">{message}</p>
          <button type="button" onClick={() => window.location.reload()} className="mt-5 rounded-md border border-line px-4 py-2 text-sm font-semibold text-bone hover:bg-raise">
            Повторить подключение
          </button>
        </section>
      </main>
    );
  }
  switch (pathname) {
    case "/":
      return <Landing />;
    case "/register":
      return (
        <GuestOnly>
          <Register />
        </GuestOnly>
      );
    case "/login":
      return (
        <GuestOnly>
          <Login />
        </GuestOnly>
      );
    case "/app":
      return (
        <Protected>
          <Dashboard />
        </Protected>
      );
    case "/profile":
      return (
        <Protected>
          <Profile />
        </Protected>
      );
    case "/practice":
      return (
        <Protected>
          <Practice />
        </Protected>
      );
    case "/contests":
      return (
        <Protected>
          <Contests />
        </Protected>
      );
    case "/freelance":
      return <Protected>{freelancePage}</Protected>;
    default:
      if (pathname.startsWith("/practice/")) {
        return (
          <Protected>
            <Suspense fallback={<FullScreenLoader />}>
              <TaskPage taskId={decodeURIComponent(pathname.slice("/practice/".length))} />
            </Suspense>
          </Protected>
        );
      }
      return <NotFound />;
  }
}

export default function App() {
  return (
    <Router>
      <AuthProvider>
        <GameProvider>
          <Routes />
        </GameProvider>
      </AuthProvider>
    </Router>
  );
}
