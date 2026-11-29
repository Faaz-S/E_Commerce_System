"use client";

import { useState } from "react";
import type { Address, Payment, ProfileInput } from "@/lib/contracts";
import { demoCards, emptyAddress } from "@/lib/store";

const addressFields = [
  ["name", "Recipient name", "name"], ["line1", "Street address", "address-line1"],
  ["line2", "Apartment or unit (optional)", "address-line2"], ["city", "City", "address-level2"],
  ["region", "Province, state or region", "address-level1"], ["postal", "Postal or ZIP code", "postal-code"],
  ["country", "Country", "country-name"],
] as const;

export function readAddress(form: FormData, prefix: string): Address {
  return Object.fromEntries(addressFields.map(([key]) => [key, String(form.get(prefix + "-" + key) ?? "")])) as Address;
}

export function AddressFields({ label, prefix, address }: { label: string; prefix: "shipping" | "billing"; address?: Address | null }) {
  return <fieldset className="address-fields">
    <legend>{label}</legend>
    <div className="field-grid">{addressFields.map(([key, text, completion]) =>
      <label key={key} className={key === "line1" || key === "line2" ? "wide" : undefined}>{text}
        <input name={prefix + "-" + key} defaultValue={(address ?? emptyAddress)[key]} autoComplete={prefix + " " + completion}
          required={key !== "line2"} maxLength={key === "postal" ? 20 : key === "country" ? 60 : 100} />
      </label>
    )}</div>
  </fieldset>;
}

export function CardSelect({ value, required }: { value?: Payment | null; required?: boolean }) {
  return <label>Demo payment method<select name="payment" defaultValue={value ?? (required ? "visa" : "")} required={required}>
    {!required && <option value="">No saved demo card</option>}
    {Object.entries(demoCards).map(([key, card]) => <option key={key} value={key}>{card.brand} ending {card.last4}</option>)}
  </select></label>;
}

export function readProfile(form: FormData): ProfileInput {
  return {
    name: String(form.get("name") ?? ""), email: String(form.get("email") ?? ""), phone: String(form.get("phone") ?? ""),
    shipping: form.has("shipping-name") ? readAddress(form, "shipping") : null,
    billing: form.has("billing-name") ? readAddress(form, "billing") : form.has("same-address") ? readAddress(form, "shipping") : null,
    payment: (form.get("payment") || null) as Payment | null,
  };
}

export function ProfileFields({ profile, required = false, password = false }: { profile?: ProfileInput; required?: boolean; password?: boolean }) {
  const [shipping, setShipping] = useState(required || Boolean(profile?.shipping));
  const [billing, setBilling] = useState(required || Boolean(profile?.billing));
  const [same, setSame] = useState(required || Boolean(profile?.shipping && JSON.stringify(profile.shipping) === JSON.stringify(profile.billing)));
  return <>
    <div className="field-grid">
      <label>Full name<input name="name" required maxLength={100} defaultValue={profile?.name} autoComplete="name" /></label>
      <label>Email address<input name="email" type="email" required maxLength={254} defaultValue={profile?.email} autoComplete="email" /></label>
      <label>Phone (optional)<input name="phone" type="tel" maxLength={32} defaultValue={profile?.phone} autoComplete="tel" /></label>
      {password && <label>Password<input name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" /></label>}
    </div>
    {!required && <label className="check"><input type="checkbox" checked={shipping} onChange={(e) => setShipping(e.target.checked)} /> Save a shipping address</label>}
    {shipping && <AddressFields label="Shipping address" prefix="shipping" address={profile?.shipping} />}
    {!required && <label className="check"><input type="checkbox" checked={billing} onChange={(e) => setBilling(e.target.checked)} /> Save a billing address</label>}
    {shipping && billing && <label className="check"><input name="same-address" type="checkbox" checked={same} onChange={(e) => setSame(e.target.checked)} /> Use the shipping address for billing</label>}
    {billing && !(shipping && same) && <AddressFields label="Billing address" prefix="billing" address={profile?.billing} />}
    <CardSelect value={profile?.payment} required={required} />
  </>;
}

