"use client";

import Link from "next/link";
import type { FormEvent } from "react";
import { addressSchema, loginSchema, paymentSchema, registerSchema } from "@/lib/validation";
import { fieldErrorProps, useFormFeedback } from "./form-feedback";
import { api } from "./shop";
import { ProfileFields, readProfile } from "./profile-fields";
import { Alert, Breadcrumb, FormField, PageHeading } from "./ui";

const registration = registerSchema.extend({
  password: registerSchema.shape.password.refine((value) => value.trim().length > 0, "Enter a password with at least one non-space character."),
});
const checkoutRegistration = registration.extend({ shipping: addressSchema, billing: addressSchema, payment: paymentSchema });

export function AuthForm({ mode, next }: { mode: "login" | "register"; next: string }) {
  const registering = mode === "register";
  const feedback = useFormFeedback();
  const { errors, error, pending } = feedback;
  const title = registering ? "Create an account" : "Sign in";
  const checkout = next.split("?")[0] === "/checkout";
  const pair = (registering ? "/login" : "/register") + "?next=" + encodeURIComponent(next);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (feedback.busy.current) return;
    const element = event.currentTarget;
    const form = new FormData(element);
    const password = form.get("password");
    const payload = registering ? { ...readProfile(form), password } : { email: form.get("email"), password };
    const schema = registering ? (checkout ? checkoutRegistration : registration) : loginSchema;
    const result = schema.safeParse(payload);
    if (!result.success) {
      const issues = result.error.issues.map((issue) =>
        !registering && password === "" && issue.path[0] === "password"
          ? { ...issue, message: "Enter your password." }
          : issue);
      feedback.reportIssues(element, issues, form.has("same-address"));
      return;
    }
    feedback.start();
    try {
      await api("/api/auth/" + mode, "POST", result.data);
      window.location.assign(next);
    } catch (failure) {
      feedback.reportFailure(element, failure, { submitted: form, emailConflict: registering });
      feedback.finish();
    }
  }

  return <div className={`wrap page ${registering ? "form-page" : "narrow"}`}>
    <Breadcrumb items={[{ label: title }]} />
    <PageHeading title={title}>{checkout && <p>Your shopping bag is saved while you sign in or register.</p>}</PageHeading>
    <form className="panel form-stack" method="post" noValidate onSubmit={submit} onChange={feedback.clearFields}>
      {registering ? <ProfileFields required={checkout} password errors={errors} /> : <>
        <FormField name="email" label="Email address" errors={errors}><input name="email" type="email" required maxLength={254} autoComplete="username" {...fieldErrorProps("email", errors)} /></FormField>
        <FormField name="password" label="Password" errors={errors}><input name="password" type="password" required maxLength={128} autoComplete="current-password" {...fieldErrorProps("password", errors)} /></FormField>
      </>}
      <Alert>{error}</Alert><button className="button primary" disabled={pending}>{pending ? "Please wait…" : title}</button>
      <p className="form-note">{registering ? "Already have an account?" : "New to Signal Supply?"} <Link className="text-link" href={pair}>{registering ? "Sign in" : "Create an account"}</Link></p>
    </form>
  </div>;
}

