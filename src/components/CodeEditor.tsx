import { useEffect, useRef, type KeyboardEvent } from "react";
import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import { minimalSetup } from "codemirror";
import { javascript } from "@codemirror/lang-javascript";
import { python } from "@codemirror/lang-python";
import { bracketMatching, HighlightStyle, indentOnInput, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { Compartment, EditorState } from "@codemirror/state";
import { EditorView, highlightActiveLine, highlightActiveLineGutter, keymap, lineNumbers } from "@codemirror/view";
import { tags } from "@lezer/highlight";
import type { ProgrammingLanguage } from "../game/languages";

interface Props {
  id: string;
  language: ProgrammingLanguage;
  value: string;
  onChange: (value: string) => void;
  onRun?: () => void;
  disabled?: boolean;
  noPaste?: boolean;
  onPasteAttempt?: () => void;
  /** Подпись остаётся для скринридеров, но не показывается (когда рядом есть своя шапка). */
  hideLabel?: boolean;
}

const syntaxColors = HighlightStyle.define([
  // Не один зелёный на чёрном: ключевые слова лаймовые, строки янтарные, числа голубые.
  { tag: tags.keyword, color: "var(--color-lime-active)" },
  { tag: tags.string, color: "#fbbf24" },
  { tag: tags.number, color: "#7dd3fc" },
  { tag: tags.comment, color: "#5d655f", fontStyle: "italic" },
  { tag: tags.definition(tags.variableName), color: "#ffffff", fontWeight: "500" },
  { tag: tags.function(tags.variableName), color: "#ffffff" },
  { tag: tags.propertyName, color: "#7dd3fc" },
  { tag: tags.bool, color: "#fbbf24" },
  { tag: tags.operator, color: "var(--color-mist)" },
]);

const editorTheme = EditorView.theme(
  {
    "&": {
      border: "1px solid var(--color-line)",
      borderRadius: "0.875rem",
      backgroundColor: "#090b0a",
      color: "var(--color-bone)",
      fontFamily: "var(--font-mono)",
      fontSize: "13px",
    },
    "&.cm-focused": {
      borderColor: "var(--color-lime)",
      boxShadow: "0 0 0 2px rgb(160 189 85 / 16%)",
    },
    ".cm-scroller": {
      minHeight: "18rem",
      maxHeight: "70vh",
      overflow: "auto",
      fontFamily: "inherit",
      lineHeight: "1.85",
    },
    ".cm-content": {
      minHeight: "18rem",
      padding: "1rem 0",
      caretColor: "var(--color-lime)",
    },
    ".cm-line": { padding: "0 1rem" },
    ".cm-gutters": {
      border: "none",
      backgroundColor: "#090b0a",
      color: "#4b534e",
    },
    ".cm-activeLineGutter": { backgroundColor: "var(--color-raise)", color: "var(--color-bone)" },
    ".cm-activeLine": { backgroundColor: "rgb(255 255 255 / 3%)" },
    ".cm-cursor": { borderLeftColor: "var(--color-lime)" },
    ".cm-selectionBackground": { backgroundColor: "rgb(160 189 85 / 20%) !important" },
    "&.cm-focused .cm-selectionBackground": { backgroundColor: "rgb(160 189 85 / 24%) !important" },
  },
  { dark: true },
);

export function CodeEditor({
  id,
  language,
  value,
  onChange,
  onRun,
  disabled = false,
  noPaste = false,
  onPasteAttempt,
  hideLabel = false,
}: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const disabledCompartment = useRef(new Compartment());
  const languageCompartment = useRef(new Compartment());
  const escaped = useRef(false);
  const onChangeRef = useRef(onChange);
  const onRunRef = useRef(onRun);
  onChangeRef.current = onChange;
  onRunRef.current = onRun;

  const onKeyDownCapture = (event: KeyboardEvent<HTMLDivElement>) => {
    const editor = viewRef.current;
    if (!editor) return;

    if (noPaste && (((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "v") || (event.shiftKey && event.key === "Insert"))) {
      event.preventDefault();
      event.stopPropagation();
      onPasteAttempt?.();
      return;
    }
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      event.stopPropagation();
      onRunRef.current?.();
      return;
    }
    if (event.key === "Escape") {
      escaped.current = true;
      return;
    }
    if (event.key !== "Tab" || event.shiftKey) return;

    event.preventDefault();
    event.stopPropagation();
    if (escaped.current) {
      escaped.current = false;
      const nextButton = hostRef.current?.closest("section")?.querySelector<HTMLButtonElement>("button:not(:disabled)");
      if (nextButton) nextButton.focus();
      else editor.contentDOM.blur();
      return;
    }

    const { from, to } = editor.state.selection.main;
    editor.dispatch({ changes: { from, to, insert: "  " }, selection: { anchor: from + 2 } });
  };

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: value,
        extensions: [
          minimalSetup,
          lineNumbers(),
          highlightActiveLineGutter(),
          highlightActiveLine(),
          bracketMatching(),
          closeBrackets(),
          indentOnInput(),
          languageCompartment.current.of(language === "python" ? python() : javascript()),
          EditorState.tabSize.of(2),
          indentUnit.of("  "),
          syntaxHighlighting(syntaxColors),
          editorTheme,
          EditorView.lineWrapping,
          EditorView.editorAttributes.of({ id: `${id}-editor` }),
          EditorView.contentAttributes.of({
            "aria-label": "Редактор кода",
            "aria-describedby": `${id}-help`,
            spellcheck: "false",
            autocapitalize: "off",
            autocorrect: "off",
          }),
          disabledCompartment.current.of(EditorView.editable.of(!disabled)),
          keymap.of(closeBracketsKeymap),
          EditorView.domEventHandlers({
            blur() {
              escaped.current = false;
              return false;
            },
          }),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) onChangeRef.current(update.state.doc.toString());
          }),
        ],
      }),
    });

    viewRef.current = view;
    return () => {
      view.destroy();
      if (viewRef.current === view) viewRef.current = null;
    };
  }, [id]);

  useEffect(() => {
    const view = viewRef.current;
    if (view) {
      view.dispatch({
        effects: languageCompartment.current.reconfigure(language === "python" ? python() : javascript()),
      });
    }
  }, [language]);

  useEffect(() => {
    const view = viewRef.current;
    if (view && view.state.doc.toString() !== value) {
      view.dispatch({ changes: { from: 0, to: view.state.doc.length, insert: value } });
    }
  }, [value]);

  useEffect(() => {
    const view = viewRef.current;
    if (view) view.dispatch({ effects: disabledCompartment.current.reconfigure(EditorView.editable.of(!disabled)) });
  }, [disabled]);

  return (
    <div>
      <label id={`${id}-label`} htmlFor={`${id}-editor`} className={hideLabel ? "sr-only" : "mb-1.5 block text-sm font-medium"}>
        Редактор кода
      </label>
      <div
        ref={hostRef}
        onKeyDownCapture={onKeyDownCapture}
        onPaste={(event) => {
          if (!noPaste) return;
          event.preventDefault();
          onPasteAttempt?.();
        }}
        onDrop={(event) => {
          if (!noPaste) return;
          event.preventDefault();
          onPasteAttempt?.();
        }}
        onContextMenu={(event) => {
          if (noPaste) event.preventDefault();
        }}
        aria-labelledby={`${id}-label`}
      />
      <p id={`${id}-help`} className="mt-1.5 text-xs text-mist">
        Tab — отступ. Чтобы выйти из редактора с клавиатуры, нажмите Esc, затем Tab. Ctrl/⌘ + Enter — запустить проверку.
      </p>
    </div>
  );
}
