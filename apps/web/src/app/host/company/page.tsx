import type { Metadata } from "next";
import Link from "next/link";
import { Button, Field, Input, PageHeader, Select, StateStrip } from "@/components/ui";
import { ScreenLabel } from "@/components/host-quotes/bits";
import { vendorBySlug } from "@/lib/mock";
import { company } from "@/lib/mock-host-bookings";

export const metadata: Metadata = { title: "Company settings · MEHFLIX" };

const summaryBtn =
  "inline-flex min-h-11 min-w-58 cursor-pointer list-none items-center justify-center rounded-ctl border border-line bg-white px-5 text-sm font-bold hover:border-ink [&::-webkit-details-marker]:hidden";

function Section({
  id,
  title,
  line,
  action,
}: {
  id: string;
  title: string;
  line: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-24 border border-line bg-white px-4 py-4 md:min-h-25.5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id={`${id}-title`} className="text-lg font-bold">
            {title}
          </h2>
          <div className="mt-2 text-muted tnum">{line}</div>
        </div>
        {action}
      </div>
    </section>
  );
}

export default function CompanyPage() {
  const saved = company.savedVendors.map((s) => vendorBySlug(s)).filter((v) => !!v);
  return (
    <>
      <ScreenLabel>03 / Company settings</ScreenLabel>
      <PageHeader
        crumbs={[{ label: "Company settings" }]}
        title="Company settings"
        subtitle={`${company.name} · ${company.city}`}
      />
      <div className="flex flex-col gap-6">
        <Section
          id="team"
          title="Team members"
          line={company.team.map((m, i) => (
            <span key={m.email}>
              {i > 0 && <span aria-hidden> · </span>}
              {m.name} — {m.role}
            </span>
          ))}
          action={
            <details className="group w-full md:w-auto">
              <summary className={summaryBtn}>Invite team member</summary>
              <form className="mt-3 grid gap-3 md:w-80" action="/host/company">
                <Field label="Email" htmlFor="invite-email">
                  <Input id="invite-email" name="email" type="email" autoComplete="email" placeholder="name@company.pk" required />
                </Field>
                <Field label="Role" htmlFor="invite-role">
                  <Select id="invite-role" name="role" defaultValue="Planner">
                    <option>Planner</option>
                    <option>Finance</option>
                    <option>Viewer</option>
                  </Select>
                </Field>
                <Button type="submit">Send invite</Button>
              </form>
            </details>
          }
        />
        <Section
          id="invoice"
          title="Invoice details"
          line={
            <>
              {company.name} <span aria-hidden>·</span> NTN {company.ntn}
            </>
          }
          action={
            <details className="group w-full md:w-auto">
              <summary className={summaryBtn}>Edit invoice details</summary>
              <form className="mt-3 grid gap-3 md:w-80" action="/host/company">
                <Field label="Legal name" htmlFor="inv-name">
                  <Input id="inv-name" name="name" defaultValue={company.name} />
                </Field>
                <Field label="NTN" htmlFor="inv-ntn" hint="7 digits, dash, check digit">
                  <Input id="inv-ntn" name="ntn" inputMode="numeric" defaultValue={company.ntn} />
                </Field>
                <Field label="Billing address" htmlFor="inv-addr">
                  <Input id="inv-addr" name="address" defaultValue={company.address} />
                </Field>
                <Button type="submit">Save invoice details</Button>
              </form>
            </details>
          }
        />
        <Section
          id="saved"
          title="Saved vendors"
          line={saved.map((v, i) => (
            <span key={v.slug}>
              {i > 0 && <span aria-hidden> · </span>}
              <Link href={`/vendors/${v.slug}`} className="hover:text-ink hover:underline">
                {v.name}
              </Link>
            </span>
          ))}
        />
      </div>
      <p className="mt-6 text-sm text-muted lg:hidden">
        <Link href="/host/account" className="font-bold text-ink hover:underline">
          Your account
        </Link>{" "}
        — language, help and sign-in.
      </p>
      <StateStrip empty="No team members or saved vendors" error="Couldn’t load company details" />
    </>
  );
}
