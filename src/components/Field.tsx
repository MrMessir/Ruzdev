import { useState, type InputHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { Icon } from "./Icons";

const control =
  "w-full rounded-2xl border bg-graphite/80 px-4 text-[15px] text-bone placeholder:text-quiet transition-[background-color,border-color,box-shadow] duration-150 hover:border-mist/50 focus:border-lime-active/70 focus:bg-raise focus:outline-none focus:ring-4 focus:ring-lime-active/10 disabled:opacity-60";

function borderFor(error?: string) {
  return error ? "border-danger" : "border-line";
}

function Message({ id, error, hint }: { id: string; error?: string; hint?: string }) {
  if (error) {
    return (
      <p id={`${id}-msg`} className="mt-1.5 flex gap-1.5 text-sm text-danger" aria-live="polite">
        <Icon name="alert" size={16} className="mt-0.5 shrink-0" />
        <span>{error}</span>
      </p>
    );
  }
  if (hint) {
    return (
      <p id={`${id}-msg`} className="mt-1.5 text-sm text-mist">
        {hint}
      </p>
    );
  }
  return null;
}

interface FieldProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "id" | "className"> {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  /** Добавляет кнопку «показать / скрыть» для поля пароля. */
  reveal?: boolean;
}

export function Field({ id, label, error, hint, reveal, type = "text", ...rest }: FieldProps) {
  const [shown, setShown] = useState(false);
  const describedBy = error || hint ? `${id}-msg` : undefined;
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-medium text-mist">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={reveal && shown ? "text" : type}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`${control} h-[52px] ${borderFor(error)} ${reveal ? "pr-14" : ""}`}
          {...rest}
        />
        {reveal && (
          <button
            type="button"
            onClick={() => setShown((s) => !s)}
            aria-label={shown ? "Скрыть пароль" : "Показать пароль"}
            aria-pressed={shown}
            className="absolute right-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full text-mist transition-colors hover:bg-raise hover:text-lime-active"
          >
            <Icon name={shown ? "eyeOff" : "eye"} />
          </button>
        )}
      </div>
      <Message id={id} error={error} hint={hint} />
    </div>
  );
}

interface TextAreaProps extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "id" | "className"> {
  id: string;
  label: string;
  error?: string;
  hint?: string;
  value: string;
  max: number;
}

export function TextAreaField({ id, label, error, hint, value, max, ...rest }: TextAreaProps) {
  const describedBy = error || hint ? `${id}-msg` : undefined;
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium text-mist">
          {label}
        </label>
        <span className={`text-sm tabular-nums ${value.length > max ? "text-danger" : "text-mist"}`}>
          {value.length}/{max}
        </span>
      </div>
      <textarea
        id={id}
        value={value}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        className={`${control} min-h-28 resize-y py-3 ${borderFor(error)}`}
        {...rest}
      />
      <Message id={id} error={error} hint={hint} />
    </div>
  );
}
