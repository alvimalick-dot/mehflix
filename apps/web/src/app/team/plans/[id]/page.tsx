import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { addReplacement, assignPlan, completePlan, sendProposal, setEventManager, teamMessage, updateItem } from "@/app/actions/team";
import { ActionForm } from "@/components/plan/action-form";
import { PlanStatusPill, VendorStatusText } from "@/components/plan/status";
import { Card, Field, Input, KeyValue, PageHeader, Select, Textarea } from "@/components/ui";
import { LoadError } from "@/components/ui/load-error";
import { ApiError } from "@/lib/api/client";
import { loadOrError, rupees } from "@/lib/api/load";
import { searchVendors, toUiCategory } from "@/lib/api/marketplace";
import { formatDate, formatTime, getTeamMembers, getTeamPlan, PLAN_STATUS_LABEL } from "@/lib/api/plans";
import { cn, pkr } from "@/lib/cn";

export const metadata: Metadata = { title: "Plan · Mehflix team" };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const money = (m: string | null | undefined) => (m == null ? "—" : pkr(rupees(m)));

export default async function TeamPlanPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!UUID.test(id)) notFound();
  const [loaded, members] = await Promise.all([
    loadOrError(
      async () => {
        try {
          return await getTeamPlan(id);
        } catch (err) {
          if (err instanceof ApiError && err.status === 404) return null;
          throw err;
        }
      },
      { signInNext: `/team/plans/${id}` },
    ),
    loadOrError(getTeamMembers),
  ]);
  if (!loaded.ok) {
    return (
      <div>
        <PageHeader crumbs={[{ label: "Plans", href: "/team/plans" }, { label: "Plan" }]} title="Plan" />
        <LoadError message={loaded.message} retryHref={`/team/plans/${id}`} />
      </div>
    );
  }
  const p = loaded.data;
  if (!p) notFound();
  const team = members.ok ? members.data : [];
  const latest = p.proposals[0];
  const open = ["submitted", "in_review", "proposal_sent", "negotiating"].includes(p.status);
  const live = p.items.filter((i) => i.vendorStatus !== "replaced" && i.vendorStatus !== "declined");
  const confirmed = p.items.filter((i) => i.vendorStatus === "confirmed");
  const canPropose = open && confirmed.length > 0 && confirmed.length === live.length;
  const hidden = { planId: p.id };

  // Replacement options for declined vendors: same category and city, free on the first event day, not already in the plan.
  const firstDay = p.event.sessions[0]
    ? new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date(p.event.sessions[0].startsAt))
    : undefined;
  const inPlan = new Set(p.items.map((i) => i.vendor.slug));
  const declinedCategories = [...new Set(p.items.filter((i) => i.vendorStatus === "declined").map((i) => i.vendor.category.slug))];
  const candidates = new Map(
    await Promise.all(
      declinedCategories.map(async (cat) => {
        const found = await searchVendors({ category: toUiCategory(cat), city: p.event.city?.slug, date: firstDay, sort: "rating", page: 1, pageSize: 30 }).catch(() => null);
        return [cat, found ? found.items.filter((v) => !inPlan.has(v.slug)) : null] as const;
      }),
    ),
  );

  return (
    <div>
      <PageHeader
        crumbs={[{ label: "Plans", href: "/team/plans" }, { label: p.event.title }]}
        title={p.event.title}
        subtitle={[p.serviceLevel === "managed" ? "Full management" : "Standard", p.event.type?.name, p.event.city?.name, p.event.guestCount ? `${p.event.guestCount} guests` : null, `sent ${formatDate(p.submittedAt, true)}`]
          .filter(Boolean)
          .join(" · ")}
        actions={<PlanStatusPill status={p.status} className="text-sm" />}
      />

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_380px]">
        <div className="grid min-w-0 gap-6">
          <Card title="Customer">
            <KeyValue
              items={[
                ["Name", p.customer.name ?? "—"],
                ["Phone", p.customer.phone ? <a href={`tel:${p.customer.phone}`} className="underline">{p.customer.phone}</a> : "—"],
                ["Email", <a key="e" href={`mailto:${p.customer.email}`} className="break-all underline">{p.customer.email}</a>],
                ["Budget", p.event.budgetMaxMinor ? `up to ${money(p.event.budgetMaxMinor)}` : "Not given"],
              ]}
            />
            {p.notes && <p className="mt-3 border-s-4 border-gel bg-paper px-3 py-2 text-sm">“{p.notes}”</p>}
            <ul className="mt-3 grid gap-1 text-sm">
              {p.event.sessions.map((s) => (
                <li key={s.id}>
                  <strong>{s.name}</strong>: {formatDate(s.startsAt)} {formatTime(s.startsAt)}–{formatTime(s.endsAt)}
                </li>
              ))}
            </ul>
          </Card>

          <Card title="Vendors">
            <p className="mb-4 text-sm text-muted">
              Call each vendor, confirm the date, and record their price (what we pay them). The customer never sees vendor costs or contacts.
            </p>
            <ul className="grid gap-4">
              {p.items.map((it) => (
                <li key={it.id} className={cn("border p-4", it.vendorStatus === "replaced" ? "border-line bg-paper opacity-70" : "border-line")}>
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <a href={`/vendors/${it.vendor.slug}`} className="font-bold hover:underline" target="_blank" rel="noreferrer">
                        {it.vendor.businessName}
                      </a>
                      <p className="text-sm text-muted">
                        {it.vendor.category.name}
                        {it.session && ` · ${it.session.name}`}
                        {it.addedByTeam && " · added by team"}
                      </p>
                      <p className="mt-1 text-sm">
                        {it.vendor.phone && (
                          <a href={`tel:${it.vendor.phone}`} className="font-bold underline">
                            {it.vendor.phone}
                          </a>
                        )}
                        {it.vendor.email && <span className="text-muted"> · {it.vendor.email}</span>}
                        {it.vendor.address && <span className="text-muted"> · {it.vendor.address}</span>}
                      </p>
                      {it.notes && <p className="mt-1 text-sm">Customer note: “{it.notes}”</p>}
                      {it.vendor.packages.length > 0 && (
                        <p className="mt-1 text-xs text-muted">
                          Listed:{" "}
                          {it.vendor.packages
                            .map((pk) => `${pk.name} ${pk.priceAmount ? money(pk.priceAmount) : "on request"}${pk.priceMaxAmount ? `–${money(pk.priceMaxAmount)}` : ""}${pk.priceUnit && pk.priceUnit !== "per_event" ? ` ${pk.priceUnit.replace("_", " ")}` : ""}`)
                            .join("; ")}
                        </p>
                      )}
                    </div>
                    <div className="text-end">
                      <VendorStatusText status={it.vendorStatus} />
                      <p className="text-sm tnum">Vendor’s price: {money(it.vendorPriceMinor)}</p>
                      <p className="text-xs text-muted tnum">Commission: {it.commissionBps === null ? "not set" : `${it.commissionBps / 100}%`}</p>
                    </div>
                  </div>

                  {it.vendorStatus !== "replaced" && open && (
                    <ActionForm action={updateItem} hidden={{ ...hidden, itemId: it.id }} submitLabel="Save" variant="ink" size="sm" className="mt-3">
                      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_2fr]">
                        <Field label="Vendor answer" htmlFor={`st-${it.id}`}>
                          <Select id={`st-${it.id}`} name="vendorStatus" defaultValue={it.vendorStatus}>
                            <option value="pending">Pending</option>
                            <option value="confirmed">Confirmed</option>
                            <option value="declined">Declined</option>
                          </Select>
                        </Field>
                        <Field label="Vendor’s own price (PKR)" htmlFor={`cost-${it.id}`}>
                          <Input id={`cost-${it.id}`} name="vendorCost" inputMode="numeric" defaultValue={it.vendorPriceMinor ? String(rupees(it.vendorPriceMinor)) : ""} />
                        </Field>
                        <Field label="Notes (team only)" htmlFor={`cn-${it.id}`}>
                          <Input id={`cn-${it.id}`} name="costNotes" defaultValue={it.costNotes ?? ""} maxLength={1000} />
                        </Field>
                      </div>
                    </ActionForm>
                  )}

                  {it.vendorStatus === "declined" && open && (
                    <details className="mt-3 border-t border-line pt-3">
                      <summary className="min-h-11 cursor-pointer content-center text-sm font-bold">Suggest a replacement</summary>
                      <ActionForm action={addReplacement} hidden={{ ...hidden, replacesItemId: it.id }} submitLabel="Add replacement" variant="ink" size="sm" className="mt-2">
                        <div className="grid gap-3 sm:grid-cols-2">
                          {(() => {
                            const options = candidates.get(it.vendor.category.slug);
                            if (options === null || options === undefined) {
                              return (
                                <Field label="Vendor profile slug" htmlFor={`rs-${it.id}`} hint="Couldn’t load suggestions. Type the end of their profile link.">
                                  <Input id={`rs-${it.id}`} name="vendorSlug" required />
                                </Field>
                              );
                            }
                            if (options.length === 0) {
                              return (
                                <Field label="Vendor profile slug" htmlFor={`rs-${it.id}`} hint={`No other ${it.vendor.category.name.toLowerCase()} vendors are free that day in this city. Type a slug to add someone anyway.`}>
                                  <Input id={`rs-${it.id}`} name="vendorSlug" required />
                                </Field>
                              );
                            }
                            return (
                              <Field label={`Replacement (${options.length} free that day)`} htmlFor={`rs-${it.id}`}>
                                <Select id={`rs-${it.id}`} name="vendorSlug" required defaultValue="">
                                  <option value="" disabled>
                                    Choose a vendor…
                                  </option>
                                  {options.map((v) => (
                                    <option key={v.slug} value={v.slug}>
                                      {v.name} · ★ {v.rating.toFixed(1)} · {v.priceText}
                                    </option>
                                  ))}
                                </Select>
                              </Field>
                            );
                          })()}
                          <Field label="Vendor’s own price (PKR, optional)" htmlFor={`rc-${it.id}`}>
                            <Input id={`rc-${it.id}`} name="vendorCost" inputMode="numeric" />
                          </Field>
                        </div>
                        <Field label="Note to show the customer (optional)" htmlFor={`rn-${it.id}`}>
                          <Input id={`rn-${it.id}`} name="notes" maxLength={500} />
                        </Field>
                      </ActionForm>
                    </details>
                  )}
                </li>
              ))}
            </ul>
          </Card>

          {open && (
            <Card title="Proposal to the customer">
              {latest?.status === "countered" && (
                <p className="mb-4 border-[1.5px] border-ink bg-rev-yellow px-3 py-2 text-sm">
                  Customer offered <strong>{money(latest.counterAmountMinor)}</strong> against {money(latest.totalMinor)}
                  {latest.counterMessage ? `: “${latest.counterMessage}”` : ""} (sent before counter-offers were removed). Send a revised proposal below.
                </p>
              )}
              {!canPropose ? (
                <p className="text-sm text-muted">
                  Confirm every vendor (or replace the ones who declined) before sending a proposal. {confirmed.length} of {live.length} confirmed.
                </p>
              ) : (
                <ActionForm action={sendProposal} hidden={hidden} submitLabel={latest ? "Send revised proposal" : "Send proposal"}>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-line">
                        <th scope="col" className="py-2 text-start">Vendor</th>
                        <th scope="col" className="py-2 text-end">Vendor’s price</th>
                        <th scope="col" className="py-2 text-end">Commission</th>
                        <th scope="col" className="py-2 text-end">Customer price (PKR, at most the vendor’s)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {confirmed.map((it) => {
                        const prev = latest?.lines.find((l) => l.planItemId === it.id);
                        return (
                          <tr key={it.id} className="border-b border-line">
                            <td className="py-2">{it.vendor.businessName}</td>
                            <td className="py-2 text-end tnum text-muted">{money(it.vendorPriceMinor)}</td>
                            <td className="py-2 text-end tnum text-muted">{it.commissionBps === null ? "Not set" : `${it.commissionBps / 100}%`}</td>
                            <td className="py-2 ps-3">
                              <input type="hidden" name="lineItemId" value={it.id} />
                              <Input
                                name="linePrice"
                                inputMode="numeric"
                                required
                                aria-label={`Price for ${it.vendor.businessName}`}
                                className="text-end"
                                defaultValue={prev ? String(rupees(prev.priceMinor)) : it.vendorPriceMinor ? String(rupees(it.vendorPriceMinor)) : ""}
                              />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <div className="grid gap-3 sm:grid-cols-[160px_1fr]">
                    <Field label="Valid for (days)" htmlFor="valid-days">
                      <Input id="valid-days" name="validDays" type="number" min={1} max={60} defaultValue={7} />
                    </Field>
                    <Field label="Message to the customer (optional)" htmlFor="prop-msg">
                      <Input id="prop-msg" name="message" maxLength={2000} />
                    </Field>
                  </div>
                </ActionForm>
              )}
            </Card>
          )}

          <Card title="Messages">
            {p.messages.length === 0 ? (
              <p className="text-sm text-muted">No messages yet.</p>
            ) : (
              <ul className="grid gap-3">
                {p.messages.map((m) => (
                  <li key={m.id} className={cn("max-w-[85%] px-3 py-2 text-sm", m.fromTeam ? "ms-auto bg-rev-blue" : "border-[1.5px] border-ink bg-white")}>
                    <p className="text-xs font-bold">
                      {m.fromTeam ? `${m.author ?? "Team"} (team)` : (m.author ?? "Customer")} · {formatDate(m.createdAt, true)}
                    </p>
                    <p className="mt-1 whitespace-pre-line">{m.body}</p>
                  </li>
                ))}
              </ul>
            )}
            <ActionForm action={teamMessage} hidden={hidden} submitLabel="Send to customer" variant="ink" resetOnSuccess className="mt-4">
              <Field label="Message" htmlFor="tm-body">
                <Textarea id="tm-body" name="body" required maxLength={4000} className="min-h-20" />
              </Field>
            </ActionForm>
          </Card>
        </div>

        <aside className="grid gap-6">
          <Card title="Money">
            <KeyValue
              items={[
                ["Latest proposal", money(p.money.latestProposalTotalMinor)],
                ["Mehflix commission", money(p.money.commissionMinor)],
                ["Vendors receive", money(p.money.vendorPayoutTotalMinor)],
                ...(Number(p.money.managementFeeMinor ?? 0) > 0 ? ([["Management fee", money(p.money.managementFeeMinor)]] as [string, string][]) : []),
                [`Booking amount (${p.money.bookingAmountPercent}%${Number(p.money.managementFeeMinor ?? 0) > 0 ? " + fee" : ""})`, money(p.money.bookingAmountMinor)],
              ]}
            />
            {p.money.payments.length > 0 && (
              <ul className="mt-3 grid gap-1 text-sm">
                {p.money.payments.map((x) => (
                  <li key={x.id} className="tnum">
                    {formatDate(x.createdAt)}: {money(x.amount)} · {x.status}
                    {rupees(x.refunded) > 0 && ` · refunded ${money(x.refunded)}`}
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Planner">
            <p className="text-sm">{p.coordinator?.name ? `Assigned to ${p.coordinator.name}.` : "Not assigned yet."}</p>
            {p.status !== "completed" && p.status !== "cancelled" && (
              <ActionForm action={assignPlan} hidden={hidden} submitLabel={p.coordinator ? "Reassign" : "Assign"} variant="secondary" size="sm" className="mt-3">
                <Field label="Team member" htmlFor="assign-to">
                  <Select id="assign-to" name="coordinatorId" defaultValue={p.coordinator?.id ?? ""}>
                    <option value="">Me</option>
                    {team.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </Select>
                </Field>
              </ActionForm>
            )}
          </Card>

          {p.serviceLevel === "managed" && ["accepted", "booked"].includes(p.status) && (
            <Card title="Event manager">
              <p className="text-sm">{p.eventManager ? `${p.eventManager.name ?? "Team member"} · ${p.eventManager.phone ?? "no phone"}` : "Not set. The customer sees this person’s name and number."}</p>
              <ActionForm action={setEventManager} hidden={hidden} submitLabel="Set event manager" variant="secondary" size="sm" className="mt-3">
                <Field label="Team member" htmlFor="em-user">
                  <Select id="em-user" name="userId" defaultValue={p.eventManager?.id ?? ""} required>
                    <option value="">Choose…</option>
                    {team.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} {m.phone ? `(${m.phone})` : "(no phone)"}
                      </option>
                    ))}
                  </Select>
                </Field>
              </ActionForm>
            </Card>
          )}

          {p.status === "booked" && (
            <Card title="After the event">
              <ActionForm action={completePlan} hidden={hidden} submitLabel="Mark event complete" variant="ink" size="sm">
                <label className="flex min-h-11 items-center gap-2 text-sm">
                  <input type="checkbox" name="confirm" className="size-5" /> The event has happened
                </label>
              </ActionForm>
            </Card>
          )}

          <Card title="History">
            <ol className="grid gap-1.5 text-sm">
              {p.timeline.map((t, i) => (
                <li key={i}>
                  <span className="text-muted tnum">{formatDate(t.at, true)}</span>
                  <br />
                  {PLAN_STATUS_LABEL[t.to]}
                  {t.reason && <span className="text-muted"> · {t.reason}</span>}
                </li>
              ))}
            </ol>
          </Card>
        </aside>
      </div>
    </div>
  );
}
