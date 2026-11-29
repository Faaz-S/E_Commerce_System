"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { api, message } from "./shop";
import { ProfileFields, readProfile } from "./profile-fields";
import { Alert, Breadcrumb, PageHeading } from "./ui";

export function AuthForm({ mode, next }: { mode: "login" | "register"; next: string }) {
  const registering = mode === "register";
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const title = registering ? "Create an account" : "Sign in";
  const checkout = next.split("?")[0] === "/checkout";
  const pair = (registering ? "/login" : "/register") + "?next=" + encodeURIComponent(next);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = form.get("password");
    const payload = registering ? { ...readProfile(form), password } : { email: form.get("email"), password };
    setPending(true); setError("");
    try {
      await api("/api/auth/" + mode, "POST", payload);
      window.location.assign(next);
    } catch (error) {
      setError(message(error));
      setPending(false);
    }
  }

  return <div className={`wrap page ${registering ? "form-page" : "narrow"}`}>
    <Breadcrumb items={[{ label: title }]} />
    <PageHeading title={title}>{checkout && <p>Your shopping bag is saved while you sign in or register.</p>}</PageHeading>
    <form className="panel form-stack" onSubmit={submit}>
      {registering ? <ProfileFields required={checkout} password /> : <>
        <label>Email address<input name="email" type="email" required maxLength={254} autoComplete="username" /></label>
        <label>Password<input name="password" type="password" required maxLength={128} autoComplete="current-password" /></label>
      </>}
      <Alert>{error}</Alert><button className="button primary" disabled={pending}>{pending ? "Please wait…" : title}</button>
      <p className="form-note">{registering ? "Already have an account?" : "New to Signal Supply?"} <Link className="text-link" href={pair}>{registering ? "Sign in" : "Create an account"}</Link></p>
    </form>
  </div>;
}

