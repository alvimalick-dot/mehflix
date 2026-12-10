import type { Metadata } from "next";
import { sendPlan } from "@/app/actions/plan";
import { ActionForm } from "@/components/plan/action-form";
import { ButtonLink, Card, EmptyState, KeyValue, PageHeader } from "@/components/ui";
import { loadOrError } from "@/lib/api/load";
import { getCities, getEventTypes, getVendor } from "@/lib/api/marketplace";
import { getManagementFee } from "@/lib/api/plans";
import { ServiceLevelOptions } from "@/components/plan/service-level";
import { getVerifiedSessionUser } from "@/lib/api/session";
import { missingForSubmit, readPlan } from "@/lib/plan-draft";

export const metadata: Metadata = { title: "Send your plan · MEHFLIX" };

/** After sign-in: “Send this plan to Mehflix?” The guest plan is only cleared once the API has it. */
export default async function SubmitPlanPage() {
  const [plan, user] = await Promise.all([readPlan(), getVerifiedSessionUser()]);
  const missing = missingForSubmit(plan);

  if (!plan || plan.items.length === 0) {
    return (
      <div>
        <PageHeader crumbs={[{ label: "My plans", href: "/host/plans" }, { label: "Send" }]} title="Send your plan" />
        <EmptyState
          title="There’s no plan to send"
          body="Your plan may already have been sent. Check My plans, or start a new one."
          action={
            <div className="flex flex-wrap gap-3">
              <ButtonLink href="/host/plans">My plans</ButtonLink>
              <ButtonLink href="/plan" variant="secondary">
                Start a plan
              </ButtonLink>
            </div>
          }
        />
      </div>
    );
  }

  const [types, cities, vendors, feeMinor] = await Promise.all([
    loadOrError(getEventTypes),
    loadOrError(getCities),
    Promise.all(plan.items.map((i) => getVendor(i.slug).then((v) => v.vendor.name).catch(() => "A vendor no longer listed"))),
    getManagementFee(),
  ]);
  const type = types.ok ? types.data.find((t) => t.code === plan.eventType)?.name : undefined;
  const city = cities.ok ? cities.data.find((c) => c.slug === plan.citySlug)?.name : undefined;
  const isCustomer = user?.roles.includes("customer");

  return (
    <div className="max-w-3xl">
      <PageHeader
        crumbs={[{ label: "My plan", href: "/plan" }, { label: "Send" }]}
        title="Send this plan to Mehflix?"
        subtitle="Our team confirms each vendor for your dates and sends you one price. Nothing is booked or paid yet."
      />
      <Card title={plan.title ?? (type ? `${type}${city ? ` in ${city}` : ""}` : "Your event")}>
        <KeyValue
          items={[
            ["Event", type ?? "—"],
            ["City", city ?? "—"],
            ["Guests", plan.guestCount ? plan.guestCount.toLocaleString("en-PK") : "—"],
            ["Days", plan.sessions.map((s) => `${s.name} · ${s.date} · ${s.start}–${s.end}`).join("; ") || "—"],
            ["Vendors", vendors.join(", ")],
          ]}
        />
        {plan.notes && <p className="mt-3 text-sm">“{plan.notes}”</p>}
      </Card>

      {missing.length > 0 ? (
        <EmptyState
          className="mt-6"
          title="A few details are missing"
          body={missing.join(" ")}
          action={<ButtonLink href="/plan">Finish my plan</ButtonLink>}
        />
      ) : !isCustomer ? (
        <EmptyState
          className="mt-6"
          tone="error"
          title="This account can’t send plans"
          body="It’s set up for supplying events. Sign out and sign in with your personal mobile number to send this plan."
        />
      ) : (
        <div className="mt-6 grid gap-3">
          <ActionForm action={sendPlan} submitLabel="Yes, send my plan" pendingLabel="Sending…" size="lg">
            <ServiceLevelOptions feeMinor={feeMinor} current="standard" />
          </ActionForm>
          <p className="text-sm text-muted">
            Want to change something first?{" "}
            <a href="/plan" className="font-bold underline">
              Edit my plan
            </a>
            . We’ll reach you on {user?.phone ?? user?.email}.
          </p>
        </div>
      )}
    </div>
  );
}
