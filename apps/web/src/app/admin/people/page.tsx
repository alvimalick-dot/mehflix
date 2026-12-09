import { PageHeader, StateStrip } from "@/components/ui";
import { DataSourceBadge } from "@/components/ui/data-source";
import { DataTable, type TableRow } from "@/components/admin/data-table";
import { outlineButton } from "@/components/admin/fields";
import { getUsers } from "@/lib/api/admin";
import { load } from "@/lib/api/load";
import { accounts } from "@/lib/mock-admin";

export const metadata = { title: "People and companies · MEHFLIX admin" };

const tierText = { listed: "Listed", verified: "Verified", trusted: "Trusted" } as const;
const PAGE_SIZE = 20;
const NO_ENDPOINT = "Not available yet: the API has no endpoint to suspend, reinstate or re-tier user accounts.";

export default async function PeoplePage({ searchParams }: { searchParams: Promise<{ q?: string; page?: string }> }) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().slice(0, 100);
  const page = Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1);

  const loaded = await load(
    () => getUsers({ q: q || undefined, page, pageSize: PAGE_SIZE }),
    () => {
      const items = q ? accounts.filter((a) => a.name.toLowerCase().includes(q.toLowerCase())) : accounts;
      return { items, total: q ? items.length : 15, page: 1, pageSize: PAGE_SIZE };
    },
    { needsAuth: true },
  );
  const live = loaded.source === "api";
  const { items, total } = loaded.data;

  const rows: TableRow[] = items.map((a) => ({
    id: a.id,
    label: a.name,
    filter: a.type,
    sort: a.name,
    cells: [
      a.email && a.email !== a.name ? (
        <span key="n">
          {a.name}
          <span className="block text-xs font-normal text-muted">{a.email}</span>
        </span>
      ) : (
        a.name
      ),
      a.type,
      a.city,
      a.tier ? tierText[a.tier] : <span className="text-muted">Not applicable</span>,
      <span key="s" className="inline-flex items-center gap-2">
        <span aria-hidden className={a.status === "Active" ? "h-2 w-2 rounded-full bg-success" : "h-2 w-2 rounded-full bg-error"} />
        {a.status}
      </span>,
    ],
  }));

  return (
    <div>
      <DataSourceBadge loaded={loaded} />
      <PageHeader
        crumbs={[{ label: "People & companies", href: "/admin/people" }, { label: "Operations" }]}
        title="People and companies"
        subtitle="Manage access, trust tiers and operational status."
      />
      <form role="search" action="/admin/people" className="mb-4 flex flex-wrap items-end gap-3">
        <div className="flex min-w-72 flex-col border border-line bg-white px-3 py-2.5 focus-within:border-ink">
          <label htmlFor="people-q" className="text-xs font-bold text-muted">
            Search name or email
          </label>
          <input
            id="people-q"
            name="q"
            type="search"
            defaultValue={q}
            maxLength={100}
            className="mt-0.5 min-h-7 w-full bg-transparent text-[15px] text-ink outline-none placeholder:text-muted"
            placeholder="e.g. Ali Raza"
          />
        </div>
        <button type="submit" className={outlineButton}>
          Search
        </button>
      </form>
      <DataTable
        title="Accounts · Vendors / Customers / Companies"
        columns={["Account", "Type", "City", "Trust tier", "Status"]}
        rows={rows}
        total={total}
        noun="accounts"
        footerActions
        pagination={
          live ? { page, pageCount: Math.ceil(total / PAGE_SIZE), pageSize: PAGE_SIZE, basePath: "/admin/people", extra: { q } } : undefined
        }
        bulkActions={[
          { label: "Suspend selected", done: "Suspended", unavailable: live ? NO_ENDPOINT : undefined },
          { label: "Reinstate selected", done: "Reinstated", unavailable: live ? NO_ENDPOINT : undefined },
          { label: "Change trust tier", done: "Trust tier review opened for", tone: "primary", unavailable: live ? NO_ENDPOINT : undefined },
        ]}
      />
      <StateStrip empty="No records to display" error="Couldn't load people & companies" emptyAction="Clear filters" />
    </div>
  );
}
