"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import type { ZodIssue } from "zod";
import { ApiError, message } from "./shop";
import { fieldErrorId } from "./ui";

export type FieldErrors = Record<string, string>;

export function fieldErrorProps(name: string, errors: FieldErrors) {
  return errors[name] ? { "aria-invalid": true, "aria-describedby": fieldErrorId(name) } : {};
}

function fieldControl(form: HTMLFormElement, name: string) {
  const field = form.elements.namedItem(name);
  return field instanceof HTMLElement && !field.matches(':disabled, input[type="hidden"]') ? field : null;
}

export function useFormFeedback() {
  const [errors, setErrors] = useState<FieldErrors>({});
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const focusForm = useRef<HTMLFormElement | null>(null);

  useEffect(() => {
    const form = focusForm.current;
    focusForm.current = null;
    if (!form) return;
    for (const field of Array.from(form.elements)) {
      if (field instanceof HTMLElement && Object.hasOwn(errors, field.getAttribute("name") || "")) {
        field.focus();
        break;
      }
    }
  }, [errors]);

  function report(form: HTMLFormElement, issues: { path: readonly PropertyKey[]; message: string }[]) {
    const next: FieldErrors = {};
    let general = "";
    for (const issue of issues) {
      const name = issue.path.join("-");
      if (name && fieldControl(form, name)) next[name] ??= issue.message;
      else general ||= issue.message;
    }
    focusForm.current = Object.keys(next).length ? form : null;
    setErrors(next);
    setError(general);
  }

  function reportIssues(form: HTMLFormElement, issues: readonly ZodIssue[], sameAddress = false) {
    report(form, issues.map((issue) => ({
      ...issue,
      path: sameAddress && issue.path[0] === "billing" ? ["shipping", ...issue.path.slice(1)] : issue.path,
      message: issue.path[0] === "payment" ? "Choose a valid demo card." : issue.message,
    })));
  }

  function reportFailure(form: HTMLFormElement, failure: unknown, options?: { submitted: FormData; emailConflict?: boolean }) {
    const text = message(failure);
    const duplicate = options?.emailConflict && failure instanceof ApiError && failure.status === 409
      && text === "An account with that email already exists.";
    const field = failure instanceof ApiError && failure.status === 400
      && /^([a-zA-Z]+(?:\.[a-zA-Z0-9]+)*): (.+)$/.exec(text);
    const path = duplicate ? ["email"] : field ? field[1].split(".") : null;
    const name = path?.join("-");
    if (path && name && fieldControl(form, name)) {
      if (options && options.submitted.get(name) !== new FormData(form).get(name)) {
        setError("The previous submission was rejected. Review your changes and try again.");
      } else {
        report(form, [{ path, message: field ? field[2] : text }]);
      }
      return;
    }
    setError(text);
  }

  function clearFields(event: FormEvent<HTMLFormElement>) {
    const field = event.target;
    if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) return;
    const name = field.name;
    const prefix = field.dataset.clearsErrors;
    setErrors((previous) => {
      if (!Object.hasOwn(previous, name) && !prefix) return previous;
      return Object.fromEntries(Object.entries(previous).filter(([key]) => key !== name && (!prefix || !key.startsWith(prefix))));
    });
  }

  function start() {
    busy.current = true;
    focusForm.current = null;
    setPending(true);
    setErrors({});
    setError("");
  }

  function finish() {
    busy.current = false;
    setPending(false);
  }

  return { errors, error, pending, busy, report, reportIssues, reportFailure, clearFields, start, finish };
}
