import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { removeFromPlan } from "@/app/actions/plan";
import { ButtonLink, Card, Display, EmptyState, KeyValue, PageHeader } from "@/components/ui";
import { EventDetailsForm } from "@/components/plan/event-details-form";
import { ApiError } from "@/lib/api/client";
import { loadOrError, rupees } from "@/lib/api/load";
import { getCategories, getCities, getEventTypes, getVendor, type PriceDisplay } from "@/lib/api/marketplace";
import { getSessionUser } from "@/lib/api/session";
import { pkr } from "@/lib/cn";
import { missingForSubmit, readPlan, type GuestPlan } from "@/lib/plan-draft";

export const metadata: Metadata = { title: "My plan · MEHFLIX" };

type LoadedItem = GuestPlan["items"][number] & {
  vendor: Awaited<ReturnType<typeof getVendor>>["vendor"] | null;
};

/** Rough guide per vendor: [low, high] rupees, or null when only our team can price it. */
function estimate(p: PriceDisplay | null, guests: number): [number, number | null] | null {
  if (!p || p.mode === "on_request" || !p.from) return null;
  const from = rupees(p.from);
  const to = p.to ? rupees(p.to) : null;
  if (p.unit === "per_head") return [from * guests, to !== null ? to * guests : null];
  if (p.unit === "per_dish") return null; // depends on the menu
  return [from, p.mode === "range" ? to : null];
}

function todayPkt() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());
}

export default async function MyPlanPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const plan = await readPlan();
  const [types, cities, cats, user] = await Promise.all([
    loadOrError(getEventTypes),
    loadOrError(getCities),
    loadOrError(getCategories),
    getSessionUser(),
  ]);

  const items: LoadedItem[] = await Promise.all(
    (plan?.items ?? []).map(async (i) => {
      try {
        return { ...i, vendor: (await getVendor(i.slug)).vendor };
      } catch (err) {
        if (err instanceof ApiError && (err.status === 404 || err.status === 400)) return { ...i, vendor: null };
        throw err;
      }
    }),
  ).catch(() => (plan?.items ?? []).map((i) => ({ ...i, vendor: null })));

  const type = types.ok ? types.data.find((t) => t.code === plan?.eventType) : undefined;
  const city = cities.ok ? cities.data.find((c) => c.slug === plan?.citySlug) : undefined;
  const guests = plan?.guestCount ?? 0;
  const missing = missingForSubmit(plan);

  // Group vendors by category.
  const groups = new Map<string, LoadedItem[]>();
  for (const it of items) {
    const k = it.vendor?.category ?? "No longer listed";
    groups.set(k, [...(groups.get(k) ?? []), it]);
  }

  let low = 0;
  let high = 0;
  let openEnded = false;
  let teamPriced = 0;
  for (const it of items) {
    const e = it.vendor ? estimate(it.vendor.priceDisplay, guests || 1) : null;
    if (!e) teamPriced++;
    else {
      low += e[0];
      if (e[1] === null) openEnded = true;
      else high += e[1];
    }
  }

  const firstDate = plan?.sessions[0]?.date;
  const browseQuery = new URLSearchParams({
    ...(city ? { city: city.name } : {}),
    ...(firstDate ? { date: firstDate } : {}),
    ...(plan?.eventType ? { eventType: plan.eventType } : {}),
  }).toString();
  const suggested = (type?.suggestedCategories.length ? type.suggestedCategories : cats.ok ? cats.data.map((c) => c.uiSlug) : []).slice(0, 8);
  const catName = (ui: string) => (cats.ok ? cats.data.find((c) => c.uiSlug === ui)?.name : undefined) ?? ui.replace(/-/g, " ");
  const inPlan = new Set(items.map((i) => i.vendor?.categorySlug).filter(Boolean));
  const sessionName = (key?: string) => plan?.sessions.find((s) => s.key === key)?.name;

  return (
    <div>
      <PageHeader
        title="My plan"
        subtitle={
          type || city
            ? [type?.name, city?.name, guests ? `${guests.toLocaleString("en-PK")} guests` : null].filter(Boolean).join(" · ")
            : "Pick the vendors you like. Our team gets their prices and books them for you."
        }
      />

      {sp.started && (
        <p role="status" className="mb-6 border-[1.5px] border-ink bg-rev-blue px-4 py-3 text-sm">
          Your plan is started. Check the days below, then add vendors from the categories you need.
        </p>
      )}

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_340px] lg:gap-10">
        <div className="grid min-w-0 gap-6">
          <Card title="Your event">
            {types.ok && cities.ok ? (
              <EventDetailsForm
                eventTypes={types.data}
                cities={cities.data}
                minDate={todayPkt()}
                initial={{
                  eventType: plan?.eventType,
                  citySlug: plan?.citySlug,
                  guestCount: plan?.guestCount,
                  budgetMax: plan?.budgetMaxMinor ? plan.budgetMaxMinor / 100 : undefined,
                  title: plan?.title,
                  notes: plan?.notes,
                  sessions: plan?.sessions ?? [],
                }}
              />
            ) : (
              <p className="text-sm text-error" role="alert">
                {!types.ok ? types.message : !cities.ok ? cities.message : ""}
              </p>
            )}
          </Card>

          <section aria-labelledby="vendors-heading">
            <Display as="h2" className="text-[1.75rem]">
              <span id="vendors-heading">Vendors in your plan</span>
            </Display>
            {items.length === 0 ? (
              <EmptyState
                className="mt-4"
                title="No vendors yet"
                body="Open a category, look at profiles and prices, and tap “Add to my plan”. You can mix venues, caterers, decor and more."
              />
            ) : (
              <div className="mt-4 grid gap-5">
                {[...groups.entries()].map(([group, list]) => (
                  <div key={group}>
                    <h3 className="text-sm font-bold text-muted">{group}</h3>
                    <ul className="mt-2 grid gap-2">
                      {list.map((it) => (
                        <li key={`${it.vendorId}:${it.sessionKey ?? ""}`} className="flex gap-3 border border-line bg-white p-3">
                          {it.vendor && <Image src={it.vendor.image} alt="" width={72} height={72} className="size-18 shrink-0 object-cover" />}
                          <div className="min-w-0 flex-1">
                            {it.vendor ? (
                              <Link href={`/vendors/${it.vendor.slug}`} className="font-bold hover:underline">
                                {it.vendor.name}
                              </Link>
                            ) : (
                              <p className="font-bold">This vendor is no longer listed</p>
                            )}
                            <p className="mt-1 text-sm text-muted tnum">
                              {it.vendor?.priceText ?? "Remove it, or our team will suggest someone similar."}
                              {sessionName(it.sessionKey) && ` · for ${sessionName(it.sessionKey)}`}
                            </p>
                            {it.notes && <p className="mt-1 text-sm">“{it.notes}”</p>}
                          </div>
                          <form action={removeFromPlan} className="shrink-0">
                            <input type="hidden" name="vendorId" value={it.vendorId} />
                            {it.sessionKey && <input type="hidden" name="sessionKey" value={it.sessionKey} />}
                            <button type="submit" className="min-h-11 px-2 text-sm font-bold hover:underline">
                              Remove<span className="sr-only"> {it.vendor?.name ?? "vendor"}</span>
                            </button>
                          </form>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section aria-labelledby="add-heading">
            <Display as="h2" className="text-[1.5rem]">
              <span id="add-heading">{type ? `Add vendors for your ${type.name.toLowerCase()}` : "Add vendors"}</span>
            </Display>
            <p className="mt-1 text-sm text-muted">{firstDate ? "We only show vendors who are free on your first date." : "Add your date above to see who’s free."}</p>
            <ul className="mt-3 flex flex-wrap gap-2">
              {suggested.map((ui) => (
                <li key={ui}>
                  <Link
                    href={`/search?category=${ui}${browseQuery ? `&${browseQuery}` : ""}`}
                    className="inline-flex min-h-11 items-center gap-2 border border-line bg-white px-4 text-sm font-bold hover:border-ink"
                  >
                    {inPlan.has(ui) && <span aria-label="already in your plan">✓</span>}
                    {catName(ui)}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        </div>

        <aside aria-label="Send your plan" className="border-[1.5px] border-ink bg-white p-5 lg:sticky lg:top-6">
          <Display as="h2" className="text-[1.5rem]">
            Rough guide
          </Display>
          <KeyValue
            className="mt-2"
            items={[
              ["Vendors", String(items.length)],
              [
                "Listed prices",
                low > 0 ? (openEnded || high <= low ? `from ${pkr(low)}` : `${pkr(low)} – ${pkr(high)}`) : "—",
              ],
              ["Priced by our team", String(teamPriced)],
            ]}
          />
          <p className="mt-3 text-xs text-muted">
            A guide from vendors’ listed prices{guests ? ` for ${guests.toLocaleString("en-PK")} guests` : ""}. It isn’t a quote: our team agrees
            the final price with each vendor and sends you one proposal.
          </p>

          {missing.length > 0 ? (
            <div className="mt-5">
              <p className="text-sm font-bold">Before you send:</p>
              <ul className="mt-1 list-disc ps-5 text-sm text-muted">
                {missing.map((m) => (
                  <li key={m}>{m}</li>
                ))}
              </ul>
              <span aria-disabled className="mt-4 flex min-h-12 items-center justify-center bg-line px-6 font-bold text-muted">
                Send to Mehflix
              </span>
            </div>
          ) : (
            <div className="mt-5">
              <ButtonLink href="/host/plans/submit" size="lg" className="w-full">
                Send to Mehflix
              </ButtonLink>
              <p className="mt-2 text-xs text-muted">
                {user ? "You’ll confirm on the next screen." : "You’ll sign in with your mobile number first. Your plan is kept."} Free to send. Nothing is booked
                until you accept a price.
              </p>
            </div>
          )}

          <ol className="mt-6 grid gap-2 border-t border-line pt-4 text-sm">
            <li>
              <strong>1.</strong> You send this plan.
            </li>
            <li>
              <strong>2.</strong> Our team confirms each vendor and gets the best price.
            </li>
            <li>
              <strong>3.</strong> You get one proposal, and can ask for a better price.
            </li>
            <li>
              <strong>4.</strong> Pay a booking amount and we book everyone.
            </li>
          </ol>
        </aside>
      </div>
    </div>
  );
}
