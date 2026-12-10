import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { notFound, redirect } from "next/navigation";
import { payBookingAmount } from "@/app/actions/plan";
import { ActionForm } from "@/components/plan/action-form";
import { Card, KeyValue, PageHeader } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { ApiError } from "@/lib/api/client";
import { loadOrError, rupees } from "@/lib/api/load";
import { describeRefundRule, getMyPlan, getPaymentConfig, getRefundRules } from "@/lib/api/plans";
import { pkr } from "@/lib/cn";

export const metadata: Metadata = { title: "Pay booking amount · MEHFLIX" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default async function PayPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [loaded, rules, payments] = await Promise.all([
    loadOrError(
      async () => {
        try {
          return await getMyPlan(id);
        } catch (err) {
          if (err instanceof ApiError && err.status === 404) return null;
          throw err;
        }
      },
      { signInNext: `/host/plans/${id}/pay` },
    ),
    loadOrError(getRefundRules),
    getPaymentConfig(),
  ]);
  if (!loaded.ok) {
    return (
      <div>
        <PageHeader crumbs={[{ label: "My plans", href: "/host/plans" }, { label: "Pay" }]} title="Pay booking amount" />
        <LoadError message={loaded.message} retryHref={`/host/plans/${id}/pay`} />
      </div>
    );
  }
  const p = loaded.data;
  if (!p) notFound();
  if (p.status !== "accepted") redirect(`/host/plans/${id}`);
  const accepted = p.proposals.find((x) => x.status === "accepted");

  return (
    <div className="max-w-2xl">
      <PageHeader
        crumbs={[
          { label: "My plans", href: "/host/plans" },
          { label: p.event.title, href: `/host/plans/${id}` },
          { label: "Pay" },
        ]}
        title="Pay the booking amount"
        subtitle="This secures your vendors for your dates."
      />

      {payments.testPayments ? (
        <p className="mb-6 border-[1.5px] border-warning bg-rev-yellow px-4 py-3 text-sm font-bold">Test payment: no money is charged.</p>
      ) : null}

      <Card title="Summary">
        <KeyValue
          items={[
            ["Agreed total", accepted ? pkr(rupees(accepted.totalMinor)) : "—"],
            ...(accepted && Number(accepted.managementFeeMinor ?? 0) > 0
              ? ([["Full management by Mehflix", pkr(rupees(accepted.managementFeeMinor))]] as [string, string][])
              : []),
            [
              `Booking amount (${p.payment.bookingAmountPercent}%${accepted && Number(accepted.managementFeeMinor ?? 0) > 0 ? " of the vendors + the fee" : ""})`,
              pkr(rupees(p.payment.bookingAmountMinor)),
            ],
            ["Paid later, with your event manager", accepted && p.payment.bookingAmountMinor ? pkr(rupees(accepted.totalMinor) - rupees(p.payment.bookingAmountMinor)) : "—"],
          ]}
        />
      </Card>

      <Card title="If you need to cancel" className="mt-6">
        <p className="text-sm">
          Vendors keep your dates free for you, so part of the booking amount is kept if you cancel late. Counted from your first event day:
        </p>
        {rules.ok && rules.data.length > 0 ? (
          <ul className="mt-2 list-disc ps-5 text-sm">
            {rules.data.map((r) => (
              <li key={r.code}>{describeRefundRule(r)}</li>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted">Ask the team about cancellation before paying.</p>
        )}
      </Card>

      {payments.onlinePayments ? (
        <ActionForm
          action={payBookingAmount}
          hidden={{ planId: p.id, idempotencyKey: randomUUID() }}
          submitLabel={`Pay ${pkr(rupees(p.payment.bookingAmountMinor))}`}
          pendingLabel="Paying…"
          size="lg"
          className="mt-6"
        >
          <label className="flex min-h-11 items-center gap-3 text-sm">
            <input type="checkbox" name="agree" required className="size-5" /> I’ve read the cancellation rules.
          </label>
        </ActionForm>
      ) : (
        <p role="status" className="mt-6 border-[1.5px] border-ink px-4 py-3 text-sm font-bold">
          Online payment is coming soon. Our team will contact you to arrange payment.
        </p>
      )}
    </div>
  );
}
