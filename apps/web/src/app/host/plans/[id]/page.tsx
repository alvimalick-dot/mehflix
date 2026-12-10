import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { acceptProposal, cancelPlan, changeServiceLevel, reviewMehflix, sendPlanMessage } from "@/app/actions/plan";
import { ServiceLevelOptions } from "@/components/plan/service-level";
import { ActionForm } from "@/components/plan/action-form";
import { PlanStatusPill, VendorStatusText } from "@/components/plan/status";
import { ButtonLink, Card, Display, Field, Input, KeyValue, PageHeader, Textarea } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { ApiError } from "@/lib/api/client";
import { loadOrError, rupees } from "@/lib/api/load";
import { describeRefundRule, formatDate, formatTime, getCancellationQuote, getManagementFee, getMyPlan, PLAN_STEPS, type CustomerPlan, type ProposalView } from "@/lib/api/plans";
import { cn, pkr } from "@/lib/cn";

export const metadata: Metadata = { title: "Your plan · MEHFLIX" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const money = (minor: string | null | undefined) => pkr(rupees(minor));

export default async function PlanPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  if (!UUID.test(id)) notFound();
  const loaded = await loadOrError(
    async () => {
      try {
        return await getMyPlan(id);
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) return null;
        throw err;
      }
    },
    { signInNext: `/host/plans/${id}` },
  );
  if (!loaded.ok) {
    return (
      <div>
        <PageHeader crumbs={[{ label: "My plans", href: "/host/plans" }, { label: "Plan" }]} title="Your plan" />
        <LoadError message={loaded.message} retryHref={`/host/plans/${id}`} />
      </div>
    );
  }
  const p = loaded.data;
  if (!p) notFound();

  const paid = rupees(p.payment.paidMinor) - rupees(p.payment.refundedMinor) > 0;
  const quote = !["completed", "cancelled"].includes(p.status) && paid ? await loadOrError(() => getCancellationQuote(id)) : null;
  const current = p.proposals.find((x) => x.status === "sent" || x.status === "countered") ?? null;
  const accepted = p.proposals.find((x) => x.status === "accepted") ?? null;
  const stepIndex = PLAN_STEPS.findIndex((s) => s.status.includes(p.status));
  const vendorName = (itemId: string) => p.items.find((i) => i.id === itemId)?.vendor.businessName ?? "Item";
  const levelChangeable = ["submitted", "in_review", "proposal_sent", "negotiating"].includes(p.status);
  const feeMinor = levelChangeable ? await getManagementFee() : null;

  return (
    <div>
      <PageHeader
        crumbs={[{ label: "My plans", href: "/host/plans" }, { label: p.event.title }]}
        title={p.event.title}
        subtitle={[p.event.type?.name, p.event.city?.name, p.event.guestCount ? `${p.event.guestCount.toLocaleString("en-PK")} guests` : null, formatDate(p.event.sessions[0]?.startsAt)]
          .filter(Boolean)
          .join(" · ")}
        actions={<PlanStatusPill status={p.status} className="text-sm" />}
      />

      {sp.sent && (
        <Banner>
          <strong>Your plan is with the Mehflix team.</strong> We’ll check each vendor for your dates and send you a price here. You’ll also get a
          notification.
        </Banner>
      )}
      {sp.paid && (
        <Banner>
          <strong>Booking amount received.</strong> Your vendors are booked. Your event manager’s details are below.
        </Banner>
      )}

      {p.status !== "cancelled" && (
        <ol aria-label="Progress" className="mb-8 grid grid-cols-3 gap-1 sm:grid-cols-6">
          {PLAN_STEPS.map((s, i) => (
            <li
              key={s.label}
              aria-current={i === stepIndex ? "step" : undefined}
              className={cn(
                "border-t-4 pt-2 text-xs font-bold",
                i < stepIndex ? "border-success text-ink" : i === stepIndex ? "border-gel text-ink" : "border-line text-muted",
              )}
            >
              {s.label}
            </li>
          ))}
        </ol>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_360px] lg:gap-10">
        <div className="grid min-w-0 gap-6">
          <NextStep plan={p} current={current} vendorName={vendorName} />

          <Card title="Vendors">
            <ul className="divide-y divide-line">
              {p.items.map((it) => {
                const replaces = it.replacesItemId ? p.items.find((x) => x.id === it.replacesItemId) : undefined;
                const line = (accepted ?? current)?.lines.find((l) => l.planItemId === it.id);
                return (
                  <li key={it.id} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <Link href={`/vendors/${it.vendor.slug}`} className={cn("font-bold hover:underline", it.vendorStatus === "replaced" && "text-muted line-through")}>
                        {it.vendor.businessName}
                      </Link>
                      <p className="text-sm text-muted">
                        {it.vendor.category.name}
                        {it.session && ` · ${it.session.name}`}
                        {it.package && ` · ${it.package.name}`}
                      </p>
                      {it.addedByTeam && (
                        <p className="mt-1 text-sm">
                          Suggested by our team{replaces ? ` in place of ${replaces.vendor.businessName}` : ""}. Accepting the proposal approves this change.
                        </p>
                      )}
                      {it.notes && <p className="mt-1 text-sm">Your note: “{it.notes}”</p>}
                      {p.status === "completed" && it.booking && (
                        <Link href={`/host/bookings/${it.booking.id}/review`} className="mt-1 inline-block text-sm font-bold underline">
                          Review {it.vendor.businessName}
                        </Link>
                      )}
                    </div>
                    <div className="text-end">
                      <VendorStatusText status={it.vendorStatus} />
                      {line && <p className="mt-1 text-sm font-bold tnum">{money(line.priceMinor)}</p>}
                    </div>
                  </li>
                );
              })}
            </ul>
            <p className="mt-4 text-xs text-muted">Mehflix is your single contact. Our team speaks to each vendor for you.</p>
          </Card>

          <Card title="Messages with the Mehflix team">
            {p.messages.length === 0 ? (
              <p className="text-sm text-muted">No messages yet. Ask us anything about your plan.</p>
            ) : (
              <ul className="grid gap-3">
                {p.messages.map((m) => (
                  <li key={m.id} className={cn("max-w-[85%] px-3 py-2 text-sm", m.fromTeam ? "border-[1.5px] border-ink bg-white" : "ms-auto bg-rev-blue")}>
                    <p className="text-xs font-bold">
                      {m.fromTeam ? "Mehflix team" : "You"} · {formatDate(m.createdAt, true)}
                    </p>
                    <p className="mt-1 whitespace-pre-line">{m.body}</p>
                  </li>
                ))}
              </ul>
            )}
            {p.status !== "cancelled" && (
              <ActionForm action={sendPlanMessage} hidden={{ planId: p.id }} submitLabel="Send message" variant="ink" resetOnSuccess className="mt-4">
                <Field label="Message" htmlFor="msg-body">
                  <Textarea id="msg-body" name="body" required maxLength={4000} className="min-h-20" placeholder="Ask a question or tell us what to change" />
                </Field>
              </ActionForm>
            )}
          </Card>
        </div>

        <aside className="grid gap-6 lg:sticky lg:top-24">
          {p.eventManager && (
            <section className="border-[1.5px] border-ink bg-white p-5" aria-labelledby="em-h">
              <p className="text-xs font-bold text-muted">Your event manager</p>
              <Display as="h2" className="mt-1 text-[1.5rem]">
                <span id="em-h">{p.eventManager.name}</span>
              </Display>
              <p className="mt-2 text-sm">In charge on the day. Call them for anything about your event.</p>
              <div className="mt-3 grid gap-1 text-sm font-bold">
                {p.eventManager.phone && <a href={`tel:${p.eventManager.phone}`} className="underline">{p.eventManager.phone}</a>}
                {p.eventManager.email && <a href={`mailto:${p.eventManager.email}`} className="break-all underline">{p.eventManager.email}</a>}
              </div>
            </section>
          )}

          <Card title="Service">
            <p className="text-sm">
              <strong>{p.serviceLevel === "managed" ? "Full management" : "Standard"}</strong>
              {p.serviceLevel === "managed"
                ? ": a Mehflix event manager handles your vendors and runs the day."
                : ": after the booking amount you get each vendor’s contact and deal with them directly."}
            </p>
            {levelChangeable && (
              <details className="mt-3">
                <summary className="min-h-11 cursor-pointer content-center text-sm font-bold">Change</summary>
                <ActionForm action={changeServiceLevel} hidden={{ planId: p.id }} submitLabel="Save" variant="ink" size="sm" className="mt-2">
                  <ServiceLevelOptions feeMinor={feeMinor} current={p.serviceLevel} />
                  {current && <p className="text-xs text-muted">Changing this withdraws the current proposal; the team sends a new one.</p>}
                </ActionForm>
              </details>
            )}
          </Card>

          <Card title="Days">
            <ul className="grid gap-2 text-sm">
              {p.event.sessions.map((s) => (
                <li key={s.id}>
                  <strong>{s.name}</strong>
                  <br />
                  {formatDate(s.startsAt)} · {formatTime(s.startsAt)}–{formatTime(s.endsAt)}
                </li>
              ))}
            </ul>
            {p.coordinator && <p className="mt-4 text-sm text-muted">Handled by {p.coordinator.name}, Mehflix team.</p>}
          </Card>

          {(accepted || paid) && (
            <Card title="Payment">
              <KeyValue
                items={[
                  ["Agreed total", accepted ? money(accepted.totalMinor) : "—"],
                  [`Booking amount (${p.payment.bookingAmountPercent}%)`, money(p.payment.bookingAmountMinor)],
                  ["Paid", money(p.payment.paidMinor)],
                  ...(rupees(p.payment.refundedMinor) > 0 ? ([["Refunded", money(p.payment.refundedMinor)]] as [string, string][]) : []),
                  ["Remaining", p.payment.balanceMinor ? money(p.payment.balanceMinor) : "—"],
                ]}
              />
              <p className="mt-3 text-xs text-muted">The remaining amount is settled with your event manager before the event.</p>
            </Card>
          )}

          {p.event.checklist.length > 0 && p.status !== "cancelled" && (
            <Card title="Checklist">
              <ul className="grid gap-1.5 text-sm">
                {p.event.checklist.map((c) => (
                  <li key={c.id} className="flex gap-2">
                    <span aria-hidden>{c.completedAt ? "✓" : "○"}</span>
                    <span className={cn(c.completedAt && "text-muted line-through")}>{c.label}</span>
                    <span className="sr-only">{c.completedAt ? "(done)" : "(to do)"}</span>
                  </li>
                ))}
              </ul>
            </Card>
          )}

          {!["completed", "cancelled"].includes(p.status) && (
            <details className="border border-line bg-white p-4">
              <summary className="min-h-11 cursor-pointer content-center text-sm font-bold">Cancel this plan</summary>
              <div className="mt-3 grid gap-3 text-sm">
                {quote?.ok ? (
                  <>
                    <p>
                      If you cancel now you get back <strong>{money(quote.data.refundMinor)}</strong> of {money(quote.data.paidMinor)} paid ({quote.data.rule}).
                    </p>
                    <ul className="list-disc ps-5 text-muted">
                      {quote.data.rules.map((r) => (
                        <li key={r.code}>{describeRefundRule(r)}</li>
                      ))}
                    </ul>
                  </>
                ) : (
                  <p className="text-muted">{paid ? "We couldn’t work out your refund right now. Message the team before cancelling." : "Nothing has been paid, so there’s no charge to cancel."}</p>
                )}
                <ActionForm action={cancelPlan} hidden={{ planId: p.id }} submitLabel="Cancel plan" variant="secondary">
                  <Field label="Reason (optional)" htmlFor="cancel-reason">
                    <Input id="cancel-reason" name="reason" maxLength={1000} />
                  </Field>
                  <label className="flex min-h-11 items-center gap-2">
                    <input type="checkbox" name="confirm" className="size-5" /> Yes, cancel my plan
                  </label>
                </ActionForm>
              </div>
            </details>
          )}
        </aside>
      </div>
    </div>
  );
}

function Banner({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="mb-6 border-[1.5px] border-ink bg-rev-blue px-4 py-3 text-sm">
      {children}
    </p>
  );
}

function ProposalTable({ proposal, vendorName }: { proposal: ProposalView; vendorName: (id: string) => string }) {
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">Price per vendor</caption>
      <tbody>
        {proposal.lines.map((l) => (
          <tr key={l.planItemId} className="border-b border-line">
            <th scope="row" className="py-2 text-start font-normal">
              {l.label ?? vendorName(l.planItemId)}
            </th>
            <td className="py-2 text-end tnum">{money(l.priceMinor)}</td>
          </tr>
        ))}
        {Number(proposal.managementFeeMinor ?? 0) > 0 && (
          <tr className="border-b border-line">
            <th scope="row" className="py-2 text-start font-normal">
              Full management by Mehflix
            </th>
            <td className="py-2 text-end tnum">{money(proposal.managementFeeMinor)}</td>
          </tr>
        )}
        <tr>
          <th scope="row" className="pt-3 text-start">
            Total
          </th>
          <td className="pt-3 text-end font-display text-[1.6rem] tnum">{money(proposal.totalMinor)}</td>
        </tr>
      </tbody>
    </table>
  );
}

function NextStep({ plan: p, current, vendorName }: { plan: CustomerPlan; current: ProposalView | null; vendorName: (id: string) => string }) {
  if (p.status === "submitted" || p.status === "in_review") {
    const confirmed = p.items.filter((i) => i.vendorStatus === "confirmed").length;
    const active = p.items.filter((i) => i.vendorStatus !== "replaced").length;
    return (
      <Card title="What’s happening">
        <p>
          {p.status === "submitted"
            ? "Your plan has arrived. A Mehflix planner will pick it up shortly."
            : `${p.coordinator?.name ?? "Our team"} is checking your vendors for your dates and getting the best price.`}
        </p>
        <p className="mt-2 text-sm text-muted tnum">
          {confirmed} of {active} vendors confirmed so far. You’ll get one proposal with the price for each vendor and the total.
        </p>
      </Card>
    );
  }

  if ((p.status === "proposal_sent" || p.status === "negotiating") && current) {
    const countered = current.status === "countered";
    return (
      <section className="border-[1.5px] border-ink bg-white p-4 md:p-5" aria-labelledby="proposal-h">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <Display as="h2" className="text-[1.6rem]">
            <span id="proposal-h">Your price proposal</span>
          </Display>
          {current.validUntil && <p className="text-sm text-muted">Valid until {formatDate(current.validUntil)}</p>}
        </div>
        {current.message && <p className="mt-2 text-sm">“{current.message}”</p>}
        <div className="mt-4">
          <ProposalTable proposal={current} vendorName={vendorName} />
        </div>
        <p className="mt-2 text-xs text-muted">
          {(() => {
            const fee = Number(current.managementFeeMinor ?? 0);
            const advance = Math.round(((Number(current.totalMinor) - fee) * p.payment.bookingAmountPercent) / 100) + fee;
            return fee > 0
              ? `To book, you pay ${p.payment.bookingAmountPercent}% of the vendors plus the management fee now (${money(String(advance))}).`
              : `To book, you pay ${p.payment.bookingAmountPercent}% now (${money(String(advance))}).`;
          })()}{" "}
          The rest is settled before the event.
        </p>

        {countered ? (
          <p className="mt-4 border border-line bg-paper px-3 py-2 text-sm">
            You offered <strong>{money(current.counterAmountMinor)}</strong>
            {current.counterMessage ? ` (“${current.counterMessage}”)` : ""}. The team will reply with a new proposal.
          </p>
        ) : (
          <div className="mt-5 grid gap-3 md:max-w-md">
            <p className="text-sm">
              Each price is the vendor’s own price or lower: you never pay more than booking them directly.
              Questions about the proposal? Message the team below.
            </p>
            <ActionForm action={acceptProposal} hidden={{ planId: p.id, proposalId: current.id }} submitLabel="Accept and book" size="lg" fullWidth />
          </div>
        )}
      </section>
    );
  }

  if (p.status === "accepted") {
    return (
      <Card title="Pay the booking amount">
        <p>
          You accepted the price. Pay the booking amount of <strong>{money(p.payment.bookingAmountMinor)}</strong> so we can book your vendors.
        </p>
        <ButtonLink href={`/host/plans/${p.id}/pay`} size="lg" className="mt-4">
          Pay booking amount
        </ButtonLink>
      </Card>
    );
  }

  if (p.status === "booked") {
    return (
      <Card title="You’re booked">
        <p>
          Every vendor is booked for your dates.{" "}
          {p.eventManager ? `${p.eventManager.name} is your event manager and will be in charge on the day.` : "We’ll introduce your event manager here soon."}
        </p>
      </Card>
    );
  }

  if (p.status === "completed") {
    return (
      <Card title="How did we do?">
        {p.platformReview ? (
          <p>
            You rated Mehflix {"★".repeat(p.platformReview.rating)}. Thank you!
          </p>
        ) : (
          <ActionForm action={reviewMehflix} hidden={{ planId: p.id }} submitLabel="Send review">
            <fieldset>
              <legend className="text-sm font-bold">Your rating</legend>
              <div className="mt-2 flex gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <label key={n} className="flex min-h-11 min-w-11 cursor-pointer items-center justify-center border border-line has-checked:border-ink has-checked:bg-ink has-checked:text-white">
                    <input type="radio" name="rating" value={n} className="sr-only" required />
                    {n}★
                  </label>
                ))}
              </div>
            </fieldset>
            <Field label="Anything to add? (optional)" htmlFor="rev-text">
              <Textarea id="rev-text" name="text" maxLength={2000} className="min-h-20" />
            </Field>
          </ActionForm>
        )}
        <p className="mt-3 text-sm text-muted">You can also review each vendor from the list below.</p>
      </Card>
    );
  }

  if (p.status === "cancelled") {
    return (
      <Card title="This plan was cancelled">
        <p>{p.cancelledAt ? `Cancelled on ${formatDate(p.cancelledAt)}.` : "Cancelled."}</p>
        <ButtonLink href="/plan" className="mt-4" variant="secondary">
          Start a new plan
        </ButtonLink>
      </Card>
    );
  }

  return null;
}
