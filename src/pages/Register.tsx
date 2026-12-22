import { useState, type FormEvent } from "react";
import { useAuth } from "../auth/AuthContext";
import { Button } from "../components/Button";
import { Field } from "../components/Field";
import { AuthLayout } from "../layouts/AuthLayout";
import { Link, safeNext, useLocation, useNavigate } from "../lib/router";
import { usePageTitle } from "../lib/usePageTitle";
import { validateConfirm, validateEmail, validateNewPassword, validateNickname } from "../lib/validation";
import { AuthError } from "../types";

type Values = { nickname: string; email: string; password: string; confirm: string };
type Key = keyof Values;
type Errors = Partial<Record<Key | "form", string>>;

function validateAll(v: Values): Errors {
  return {
    nickname: validateNickname(v.nickname),
    email: validateEmail(v.email),
    password: validateNewPassword(v.password),
    confirm: validateConfirm(v.password, v.confirm),
  };
}

export default function Register() {
  usePageTitle("Регистрация");
  const { register } = useAuth();
  const navigate = useNavigate();
  const { search } = useLocation();
  const [values, setValues] = useState<Values>({ nickname: "", email: "", password: "", confirm: "" });
  const [touched, setTouched] = useState<Partial<Record<Key, boolean>>>({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErrors, setServerErrors] = useState<Errors>({});
  const [submitting, setSubmitting] = useState(false);

  const local = validateAll(values);
  const show = (k: Key) => (touched[k] || submitted ? (serverErrors[k] ?? local[k]) : serverErrors[k]);

  const change = (k: Key, value: string) => {
    setValues((v) => ({ ...v, [k]: value }));
    setServerErrors((e) => ({ ...e, [k]: undefined, form: undefined }));
  };
  const blur = (k: Key) => setTouched((t) => ({ ...t, [k]: true }));

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitted(true);
    if (Object.values(local).some(Boolean)) return;
    setSubmitting(true);
    setServerErrors({});
    try {
      await register({ nickname: values.nickname, email: values.email, password: values.password });
      navigate(safeNext(new URLSearchParams(search).get("next")), { replace: true });
    } catch (err) {
      if (err instanceof AuthError) setServerErrors({ [err.field === "password" ? "password" : err.field]: err.message });
      else setServerErrors({ form: "Не удалось создать профиль. Попробуйте ещё раз." });
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      aside={
        <>
          <p className="flex items-center gap-2.5 text-[15px] text-lime-active">
            <span aria-hidden="true" className="size-2.5 rounded-full bg-lime shadow-[0_0_10px_#a3e635]" />
            Профиль сохраняет решения, этапы и значки
          </p>
          <h2 className="mt-4 text-[clamp(1.7rem,2.6vw,2.3rem)] font-extrabold leading-tight tracking-tight text-white">От тренажёров к реальной работе</h2>
        </>
      }
    >
      <h1 className="text-[clamp(2rem,3vw,2.5rem)] font-extrabold leading-tight tracking-[-0.03em] text-white">
        Создайте профиль<span className="text-lime">.</span>
      </h1>
      <p className="mt-3 text-base leading-relaxed text-mist">Бесплатно. Решения и прогресс сохраняются в аккаунте.</p>

      <form onSubmit={onSubmit} noValidate className="mt-9 space-y-4">
        {serverErrors.form && (
          <p role="alert" className="rounded-2xl border border-danger/40 bg-danger/10 p-3.5 text-sm leading-relaxed text-danger">
            {serverErrors.form}
          </p>
        )}
        <Field id="nickname" label="Никнейм" autoComplete="username" placeholder="например, alex_dev" value={values.nickname} error={show("nickname")} hint="От 3 до 24 символов: буквы, цифры, «_» и «-»." onChange={(e) => change("nickname", e.target.value)} onBlur={() => blur("nickname")} />
        <Field id="email" label="Email" type="email" autoComplete="email" inputMode="email" placeholder="name@example.com" value={values.email} error={show("email")} onChange={(e) => change("email", e.target.value)} onBlur={() => blur("email")} />
        <Field id="password" label="Пароль" reveal autoComplete="new-password" value={values.password} error={show("password")} hint="Не короче 8 символов." onChange={(e) => change("password", e.target.value)} onBlur={() => blur("password")} />
        <Field id="confirm" label="Повторите пароль" reveal autoComplete="new-password" value={values.confirm} error={show("confirm")} onChange={(e) => change("confirm", e.target.value)} onBlur={() => blur("confirm")} />
        <Button type="submit" size="xl" block loading={submitting} className="!mt-8">
          {submitting ? "Создаём профиль…" : "Создать профиль"}
        </Button>
      </form>

      <p className="mt-8 text-center text-[15px] text-mist">
        Уже есть профиль?{" "}
        <Link to={`/login${search}`} className="font-semibold text-lime-active underline-offset-4 hover:underline">
          Войти
        </Link>
      </p>
    </AuthLayout>
  );
}
