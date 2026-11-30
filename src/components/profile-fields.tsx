"use client";

import { useState } from "react";
import type { Address, Payment, ProfileInput } from "@/lib/contracts";
import { demoCards, emptyAddress } from "@/lib/store";
import { fieldErrorProps, type FieldErrors } from "./form-feedback";
import { FormField } from "./ui";

const addressFields = [
  ["name", "Recipient name", "name"], ["line1", "Street address", "address-line1"],
  ["line2", "Apartment or unit (optional)", "address-line2"], ["city", "City", "address-level2"],
  ["region", "Province, state or region", "address-level1"], ["postal", "Postal or ZIP code", "postal-code"],
  ["country", "Country", "country-name"],
] as const;

export function readAddress(form: FormData, prefix: string): Address {
  return Object.fromEntries(addressFields.map(([key]) => [key, String(form.get(prefix + "-" + key) ?? "")])) as Address;
}

export function AddressFields({ label, prefix, address, errors, hidden = false }: {
  label: string; prefix: "shipping" | "billing"; address?: Address | null; errors: FieldErrors; hidden?: boolean;
}) {
  const [draft, setDraft] = useState(address ?? emptyAddress);
  if (hidden) return null;
  return <fieldset className="address-fields">
    <legend>{label}</legend>
    <div className="field-grid">{addressFields.map(([key, text, completion]) => {
      const name = prefix + "-" + key;
      return <FormField key={key} name={name} label={text} errors={errors} className={key === "name" || key === "line1" || key === "line2" ? "wide" : undefined}>
        <input name={name} value={draft[key]} onChange={(event) => {
          const value = event.target.value;
          setDraft((previous) => ({ ...previous, [key]: value }));
        }} autoComplete={prefix + " " + completion}
          {...fieldErrorProps(name, errors)}
          required={key !== "line2"} maxLength={key === "postal" ? 20 : key === "country" ? 60 : 100} />
      </FormField>;
    })}</div>
  </fieldset>;
}

export function CardSelect({ value, required, errors }: { value?: Payment | null; required?: boolean; errors: FieldErrors }) {
  return <FormField name="payment" label="Demo payment method" errors={errors}><select name="payment" defaultValue={value ?? (required ? "visa" : "")} required={required} {...fieldErrorProps("payment", errors)}>
    <option value="" disabled={required}>{required ? "Choose a demo card" : "No saved demo card"}</option>
    {Object.entries(demoCards).map(([key, card]) => <option key={key} value={key}>{card.brand} ending {card.last4}</option>)}
  </select></FormField>;
}

export function readProfile(form: FormData): ProfileInput {
  return {
    name: String(form.get("name") ?? ""), email: String(form.get("email") ?? ""), phone: String(form.get("phone") ?? ""),
    shipping: form.has("shipping-name") ? readAddress(form, "shipping") : null,
    billing: form.has("billing-name") ? readAddress(form, "billing") : form.has("same-address") ? readAddress(form, "shipping") : null,
    payment: (form.get("payment") || null) as Payment | null,
  };
}

export function ProfileFields({ profile, required = false, password = false, errors }: { profile?: ProfileInput; required?: boolean; password?: boolean; errors: FieldErrors }) {
  const [shipping, setShipping] = useState(required || Boolean(profile?.shipping));
  const [billing, setBilling] = useState(required || Boolean(profile?.billing));
  const [same, setSame] = useState(required || Boolean(profile?.shipping && JSON.stringify(profile.shipping) === JSON.stringify(profile.billing)));
  return <>
    <div className="field-grid">
      <FormField name="name" label="Full name" errors={errors}><input name="name" required maxLength={100} defaultValue={profile?.name} autoComplete="name" {...fieldErrorProps("name", errors)} /></FormField>
      <FormField name="email" label="Email address" errors={errors}><input name="email" type="email" required maxLength={254} defaultValue={profile?.email} autoComplete="email" {...fieldErrorProps("email", errors)} /></FormField>
      <FormField name="phone" label="Phone (optional)" errors={errors}><input name="phone" type="tel" maxLength={32} defaultValue={profile?.phone} autoComplete="tel" {...fieldErrorProps("phone", errors)} /></FormField>
      {password && <FormField name="password" label="Password" errors={errors}><input name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" {...fieldErrorProps("password", errors)} /></FormField>}
    </div>
    {!required && <label className="check"><input type="checkbox" data-clears-errors="shipping-" checked={shipping} onChange={(e) => setShipping(e.target.checked)} /> Save a shipping address</label>}
    <AddressFields label="Shipping address" prefix="shipping" address={profile?.shipping} errors={errors} hidden={!shipping} />
    {!required && <label className="check"><input type="checkbox" data-clears-errors="billing-" checked={billing} onChange={(e) => setBilling(e.target.checked)} /> Save a billing address</label>}
    {shipping && billing && <label className="check"><input name="same-address" data-clears-errors="billing-" type="checkbox" checked={same} onChange={(e) => setSame(e.target.checked)} /> Use the shipping address for billing</label>}
    <AddressFields label="Billing address" prefix="billing" address={profile?.billing} errors={errors} hidden={!billing || (shipping && same)} />
    <CardSelect value={profile?.payment} required={required} errors={errors} />
  </>;
}

