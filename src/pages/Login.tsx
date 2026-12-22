import { useState, type FormEvent } from "react";
import { useAuth } from "../auth/AuthContext";
import { Button } from "../components/Button";
import { Field } from "../components/Field";
import { AuthLayout } from "../layouts/AuthLayout";
import { Link, safeNext, useLocation, useNavigate } from "../lib/router";
import { usePageTitle } from "../lib/usePageTitle";
import { validateEmail, validateLoginPassword } from "../lib/validation";
import { AuthError } from "../types";

type Key = "email" | "password";
type Errors = Partial<Record<Key | "form", string>>;

export default function Login() {
  usePageTitle("Вход");
  const { login } = useAuth();
  const navigate = useNavigate();
  const { search } = useLocation();
  const next = safeNext(new URLSearchParams(search).get("next"));

  const [values, setValues] = useState({ email: "", password: "" });
  const [touched, setTouched] = useState<Partial<Record<Key, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  const local: Errors = { email: validateEmail(values.email), password: validateLoginPassword(values.password) };
  const show = (k: Key) => (touched[k] || submitted ? (serverErrors[k] ?? local[k]) : serverErrors[k]);

  const change = (k: Key, value: string) => {
    setValues((v) => ({ ...v, [k]: value }));
    setServerErrors({});
  };

  const fail = (err: unknown) => {
    if (err instanceof AuthError) setServerErrors({ [err.field]: err.message });
    else setServerErrors({ form: "Не удалось войти. Попробуйте ещё раз." });
    setBusy(false);
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (local.email || local.password) return;
    setBusy(true);
    setServerErrors({});
    try {
      await login(values);
      navigate(next, { replace: true });
    } catch (err) {
      fail(err);
    }
  };

  return (
    <AuthLayout
      aside={
        <>
          <p className="flex items-center gap-2.5 text-[15px] text-lime-active">
            <span aria-hidden="true" className="size-2.5 rounded-full bg-lime shadow-[0_0_10px_#a3e635]" />
            Продолжайте с того места, где остановились
          </p>
          <h2 className="mt-4 text-[clamp(1.7rem,2.6vw,2.3rem)] font-extrabold leading-tight tracking-tight text-white">От тренажёров к реальной работе</h2>
        </>
      }
    >
      <h1 className="text-[clamp(2rem,3vw,2.5rem)] font-extrabold leading-tight tracking-[-0.03em] text-white">
        С возвращением<span className="text-lime">.</span>
      </h1>
      <p className="mt-3 text-base leading-relaxed text-mist">Войдите, чтобы продолжить практику.</p>

      <form onSubmit={onSubmit} noValidate className="mt-9 space-y-5">
        {serverErrors.form && (
          <p role="alert" className="rounded-2xl border border-danger/40 bg-danger/10 p-3.5 text-sm leading-relaxed text-danger">
            {serverErrors.form}
          </p>
        )}
        <Field id="email" label="Email" type="email" autoComplete="email" inputMode="email" placeholder="name@example.com" value={values.email} error={show("email")} onChange={(e) => change("email", e.target.value)} onBlur={() => setTouched((t) => ({ ...t, email: true }))} />
        <Field id="password" label="Пароль" reveal autoComplete="current-password" value={values.password} error={show("password")} onChange={(e) => change("password", e.target.value)} onBlur={() => setTouched((t) => ({ ...t, password: true }))} />
        <Button type="submit" size="xl" block loading={busy} className="!mt-8">
          {busy ? "Входим…" : "Войти"}
        </Button>
      </form>

      <p className="mt-8 text-center text-[15px] text-mist">
        Нет профиля?{" "}
        <Link to={`/register${search}`} className="font-semibold text-lime-active underline-offset-4 hover:underline">
          Создать
        </Link>
      </p>
    </AuthLayout>
  );
}
