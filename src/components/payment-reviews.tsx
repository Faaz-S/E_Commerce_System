"use client";

import Link from "next/link";
import { useState } from "react";
import { dateLabel, money } from "@/lib/store";
import { api, message, useResource, useShop } from "./shop";
import { Alert, Breadcrumb, Empty, Loading, PageHeading } from "./ui";

type PaymentReview = {
  id: string; buyerName: string; buyerEmail: string; total: number; createdAt: string; orderId: string | null;
  payment: { brand: string; last4: string };
  status: "Pending" | "Expired" | "Approved by admin" | "Retried by customer";
};

export function PaymentReviews() {
  const { data, error, loading, reload } = useResource<{ attempts: PaymentReview[] }>("/api/admin/payments");
  const [pending, setPending] = useState("");
  const [approvalError, setApprovalError] = useState("");
  const { notice } = useShop();

  async function approve(attempt: PaymentReview) {
    setPending(attempt.id);
    setApprovalError("");
    try {
      await api("/api/admin/payments/" + attempt.id + "/approve", "POST");
      notice("Simulated payment approved and order created.");
      reload();
    } catch (failure) {
      setApprovalError(message(failure));
    } finally {
      setPending("");
    }
  }

  return <div className="wrap page admin-page">
    <Breadcrumb items={[{ label: "Admin", href: "/admin" }, { label: "Payment reviews" }]} />
    <PageHeading title="Payment reviews" />
    <p className="muted">Customers can request a review of a declined demo payment. Approval completes their order if the original bag, price and stock still match. Reviews expire after 30 minutes.</p>
    <Alert>{error || approvalError}</Alert>{loading && <Loading />}
    {data && <section className="panel payment-reviews">
      {data.attempts.length ? <div className="table-wrap"><table>
        <thead><tr><th scope="col">Customer</th><th scope="col">Demo card</th><th scope="col">Total</th><th scope="col">Requested</th><th scope="col">Status</th><th scope="col">Action</th></tr></thead>
        <tbody>{data.attempts.map((attempt) => <tr key={attempt.id}>
          <td>{attempt.buyerName}<small className="table-note">{attempt.buyerEmail}</small></td>
          <td>{attempt.payment.brand} {attempt.payment.last4}</td><td>{money(attempt.total)}</td>
          <td><time dateTime={attempt.createdAt}>{dateLabel(attempt.createdAt)}</time></td><td>{attempt.status}</td>
          <td>{attempt.status === "Pending" && <button className="button primary" disabled={Boolean(pending)} onClick={() => approve(attempt)}>{pending === attempt.id ? "Approving…" : "Approve demo payment"}</button>}
            {attempt.orderId && <Link className="text-link" href={"/admin/sales/" + attempt.orderId}>View order</Link>}
          </td>
        </tr>)}</tbody>
      </table></div> : <Empty>No customers have requested a payment review.</Empty>}
    </section>}
  </div>;
}

