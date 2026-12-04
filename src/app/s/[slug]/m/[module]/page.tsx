import Link from "next/link";
import { ChevronLeft, ChevronRight, Columns3, Download, Plus, Search, Table2, Upload, X } from "lucide-react";
import clsx from "clsx";
import { CONSENT_SOURCES, canSee, crmLocale, display, listRecords, moduleOf, recordTitle, teamMembers, tracksConsent, visibleFields } from "@/lib/crm";
import { dedupeFields } from "@/lib/records-core";
import { read } from "@/lib/db";
import { filterableFields, listQuery, NONE, PAGE_SIZE, sortableFields, viewQuery, withParams } from "@/lib/records";
import { canEdit, runtimeAccess } from "@/lib/runtime";
import { Blocked, RuntimeShell } from "@/components/runtime-shell";
import { Kanban } from "@/components/kanban";
import { RecordForm } from "@/components/record-form";
import { ActionForm } from "@/components/form";
import { FilterBar, type FilterDef } from "@/components/records/filter-bar";
import { RecordTable, type BulkField, type Column } from "@/components/records/record-table";
import { ViewsMenu } from "@/components/records/views-menu";
import { buttonClass, Empty } from "@/components/ui";
import { Icon } from "@/components/icon";
import { bulkDelete, bulkSetField, createRecord, deleteView, importCsv, moveStage, saveView } from "../../actions";

type SP = Record<string, string | undefined>;

export default async function ModulePage({ params, searchParams }: { params: Promise<{ slug: string; module: string }>; searchParams: Promise<SP> }) {
  const { slug, module } = await params;
  const sp = Object.fromEntries(Object.entries(await searchParams).filter(([, v]) => typeof v === "string")) as Record<string, string>;
  const a = await runtimeAccess(slug, `/m/${module}`);
  if (!a.ok) return <Blocked reason={a.reason} name={a.crm?.name} />;
  const { crm, base, role, user } = a;
  const mod = moduleOf(crm, module);
  if (!mod) return <Blocked reason="not_found" />;

  const href = `${base}/m/${mod.key}`;
  const fields = visibleFields(mod, role);
  const stageField = mod.fields.find((f) => f.key === mod.pipelineField && canSee(f, role));
  const valueField = mod.fields.find((f) => f.key === mod.valueField && canSee(f, role));
  const view = sp.view === "table" || !stageField ? "table" : "kanban";
  const editable = canEdit(role);
  const admin = role === "owner" || role === "admin";
  const all = listRecords(crm.id, mod.key);
  // The board shows every match (columns need them all); the table pages.
  const res = listQuery(crm, mod, role, all, sp, { paged: view === "table" });
  const filtering = !!res.q || Object.keys(res.filters).length > 0;

  const relations = Object.fromEntries(fields.filter((f) => f.type === "relation" && f.relation).map((f) => {
    const tm = moduleOf(crm, f.relation!);
    return [f.relation!, tm ? listRecords(crm.id, tm.key).map((r) => ({ id: r.id, title: recordTitle(crm, tm, r) })) : []];
  }));
  const newDefaults: Record<string, string> = stageField?.options?.[0] ? { [stageField.key]: stageField.options[0] } : {};
  // "Add" from a related list: ?new=1&link=<relation field>:<record id> pre-selects the parent record.
  const [linkKey, linkId] = (sp.link ?? "").split(":");
  const linkField = fields.find((f) => f.key === linkKey && f.type === "relation" && f.relation);
  const linkParent = linkField && moduleOf(crm, linkField.relation!);
  const linked = linkField && linkParent && listRecords(crm.id, linkParent.key).some((r) => r.id === linkId) ? { field: linkField.key, back: `/m/${linkParent.key}/${linkId}` } : undefined;
  if (linked) newDefaults[linked.field] = linkId;
  const sub = fields.find((f, i) => i > 0 && f.showInTable !== false && f.key !== mod.pipelineField && f.key !== mod.valueField && !f.sensitive);

  // Filters
  const filters: FilterDef[] = filterableFields(mod, role).slice(0, 5).map((f) => ({
    key: f.key,
    label: f.label,
    value: res.filters[f.key],
    options: f.type === "checkbox" ? [{ value: "yes", label: "Yes" }, { value: "no", label: "No" }]
      : f.type === "select" ? [...(f.options ?? []).map((o) => ({ value: o, label: o })), { value: NONE, label: "(empty)" }]
      : f.type === "multiselect" ? (f.options ?? []).map((o) => ({ value: o, label: o }))
      : f.type === "rating" ? [5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} star${n === 1 ? "" : "s"}` }))
      : f.type === "user" ? [...teamMembers(crm).map((t) => ({ value: t.email, label: t.name })), { value: NONE, label: "(empty)" }]
      : [...relationOptions(crm, f.relation), { value: NONE, label: "(empty)" }],
  }));
  // Owner: whose records these are (defaults to whoever created them).
  filters.push({ key: "_owner", label: "Owner", value: res.filters._owner, options: teamMembers(crm).map((t) => ({ value: t.email, label: t.email === user.email.toLowerCase() ? `${t.name} (me)` : t.name })) });

  // Saved views: mine plus shared ones.
  const views = read().views
    .filter((v) => v.crmId === crm.id && v.module === mod.key && (v.by === user.email || v.shared))
    .sort((x, y) => Number(y.shared) - Number(x.shared) || x.name.localeCompare(y.name))
    .map((v) => ({ id: v.id, name: v.name, query: v.query, shared: v.shared, canDelete: v.by === user.email || (v.shared && admin) }));

  // Table
  const sortable = new Set(sortableFields(mod, role).map((f) => f.key));
  const cols = fields.filter((f) => f.showInTable !== false).slice(0, 6);
  const columns: Column[] = cols.map((c) => {
    const sorted = res.sort === c.key ? res.dir : undefined;
    const next = sorted === "asc" ? { sort: c.key, dir: "desc" } : sorted === "desc" ? { sort: undefined, dir: undefined } : { sort: c.key, dir: undefined };
    return { key: c.key, label: c.label, mono: !!c.sensitive, sorted, sortHref: sortable.has(c.key) ? withParams(href, sp, { ...next, page: undefined }) : undefined };
  });
  const bulkFields: BulkField[] = fields
    .filter((f) => (f.type === "select" && f.options?.length) || f.type === "checkbox")
    .map((f) => ({ key: f.key, label: f.label, type: f.type as "select" | "checkbox", options: f.options ?? [], required: f.required }));

  const listParams = Object.fromEntries(Object.entries(sp).filter(([k]) => k !== "new" && k !== "import" && k !== "link"));

  return (
    <RuntimeShell a={a} active={mod.key}>
      <div className="px-4 sm:px-8 py-8">
        <div className="flex flex-wrap items-center gap-3 mb-5">
          <Icon name={mod.icon} className="size-5" style={{ color: crm.color }} />
          <h1 className="text-[24px] font-semibold tracking-[-0.02em]">{mod.name}</h1>
          <span className="text-muted text-sm tabular-nums">{filtering ? `${res.total} of ${all.length}` : all.length}</span>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <form className="relative" action={href}>
              {Object.entries(listParams).filter(([k]) => k !== "q" && k !== "page").map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
              <Search className="size-4 absolute left-3 top-3 text-faint" />
              <input name="q" type="search" defaultValue={res.q} placeholder={`Search ${mod.name.toLowerCase()}`} className="field !pl-9 !w-56" />
            </form>
            <ViewsMenu href={href} views={views} current={viewQuery(sp)} canShare={admin}
              save={saveView.bind(null, slug, mod.key)} remove={deleteView.bind(null, slug, mod.key)} />
            {stageField && (
              <div className="flex rounded-[10px] border border-line-strong bg-white p-0.5">
                <Link href={withParams(href, listParams, { view: undefined, page: undefined })} className={clsx("h-8 px-2.5 rounded-lg grid place-items-center", view === "kanban" ? "bg-ink text-white" : "text-muted")} aria-label="Board" title="Board"><Columns3 className="size-4" /></Link>
                <Link href={withParams(href, listParams, { view: "table" })} className={clsx("h-8 px-2.5 rounded-lg grid place-items-center", view === "table" ? "bg-ink text-white" : "text-muted")} aria-label="Table" title="Table"><Table2 className="size-4" /></Link>
              </div>
            )}
            {editable && (
              <Link href={withParams(href, listParams, { import: "1", new: undefined })} className={buttonClass("secondary")} title="Import from a CSV file"><Upload className="size-4" /> Import</Link>
            )}
            {admin && all.length > 0 && (
              <a href={withParams(`${href}/csv`, listParams, { page: undefined, view: undefined })} className={buttonClass("secondary")} title={filtering ? "Export the matching records as CSV" : "Export all records as CSV"}>
                <Download className="size-4" /> Export
              </a>
            )}
            {editable && <Link href={withParams(href, listParams, { new: "1", import: undefined })} className={buttonClass("primary")} style={{ background: crm.color }}><Plus className="size-4" /> New {mod.singular.toLowerCase()}</Link>}
          </div>
        </div>

        <FilterBar href={href} params={listParams} filters={filters} />

        {sp.new && editable && (
          <div className="card p-6 mb-6 max-w-3xl">
            <div className="flex items-center justify-between mb-5"><div className="font-semibold">New {mod.singular.toLowerCase()}</div><Link href={withParams(href, listParams, {})} aria-label="Close"><X className="size-4 text-muted" /></Link></div>
            <RecordForm fields={fields} relations={relations} values={newDefaults} team={teamMembers(crm)} action={createRecord.bind(null, slug, mod.key)} submit={`Create ${mod.singular.toLowerCase()}`}
              hidden={linked ? { $back: linked.back } : undefined}
              consent={tracksConsent(crm, mod) ? { current: null, sources: CONSENT_SOURCES } : undefined} />
          </div>
        )}

        {sp.import && editable && (
          <div className="card p-6 mb-6 max-w-3xl">
            <div className="flex items-center justify-between mb-2"><div className="font-semibold">Import {mod.name.toLowerCase()} from CSV</div><Link href={withParams(href, listParams, {})} aria-label="Close"><X className="size-4 text-muted" /></Link></div>
            <p className="text-sm text-muted mb-1">
              The first row must be column headers that match field names: {fields.map((f) => f.label).join(", ")}. Other columns are ignored.
            </p>
            <p className="text-sm text-muted mb-4">
              Choices must match an option. Dates can be YYYY-MM-DD or DD/MM/YYYY. Links to other records use the record&rsquo;s title.
              Excel: <i>File › Save as › CSV UTF-8</i>. Up to 5,000 rows or 5 MB.{" "}
              <a href={`${href}/csv?template=1`} className="text-brand underline underline-offset-2">Download a template</a>
            </p>
            <ActionForm action={importCsv.bind(null, slug, mod.key)} submit="Import records" inline>
              {dedupeFields(mod).length > 0 && (
                <label className="w-full inline-flex items-center gap-2 text-sm text-ink-2 mb-1">
                  <input type="checkbox" name="skipDuplicates" defaultChecked className="size-4 accent-[var(--crm,#3355ff)]" />
                  Skip rows whose {dedupeFields(mod).map((f) => f.label.toLowerCase()).join(" or ")} is already in {mod.name.toLowerCase()}
                </label>
              )}
              <input type="file" name="file" accept=".csv,text/csv" required
                className="block text-sm text-ink-2 file:mr-3 file:h-10 file:px-4 file:rounded-[10px] file:border file:border-line-strong file:bg-white file:text-sm file:font-medium hover:file:bg-paper file:cursor-pointer" />
            </ActionForm>
          </div>
        )}

        {res.total === 0 && !sp.new ? (
          <Empty icon={<Icon name={mod.icon} className="size-5" />}
            title={filtering ? "No matches" : `No ${mod.name.toLowerCase()} yet`}
            body={filtering ? "Try a different search or clear the filters." : `Add your first ${mod.singular.toLowerCase()}${editable ? ", or import a CSV file" : ""} to get started.`}
            action={filtering ? <Link href={withParams(href, { view: sp.view }, {})} className={buttonClass("secondary")}>Clear search and filters</Link>
              : editable ? <Link href={`${href}?new=1`} className={buttonClass("primary")} style={{ background: crm.color }}>New {mod.singular.toLowerCase()}</Link> : undefined} />
        ) : view === "kanban" && stageField ? (
          <Kanban stages={stageField.options ?? []} href={href} color={crm.color} editable={editable} money={!!valueField} currency={crmLocale(crm).currency}
            move={moveStage.bind(null, slug, mod.key)}
            cards={res.rows.map((r) => ({ id: r.id, title: recordTitle(crm, mod, r), stage: String(r.data[stageField.key] ?? ""), sub: sub ? display(crm, mod, r, sub.key) : undefined, value: valueField ? Number(r.data[valueField.key]) || 0 : undefined }))} />
        ) : res.total > 0 && (
          <>
            <RecordTable columns={columns} editable={editable} bulkFields={bulkFields}
              noun={{ one: mod.singular.toLowerCase(), many: mod.name.toLowerCase() }}
              onDelete={bulkDelete.bind(null, slug, mod.key)} onSet={bulkSetField.bind(null, slug, mod.key)}
              rows={res.rows.map((r) => ({ id: r.id, href: `${href}/${r.id}`, cells: cols.map((c) => display(crm, mod, r, c.key)) }))} />
            {res.pages > 1 && (
              <nav className="mt-4 flex items-center justify-between text-sm text-muted" aria-label="Pages">
                <span className="tabular-nums">{(res.page - 1) * PAGE_SIZE + 1}–{Math.min(res.page * PAGE_SIZE, res.total)} of {res.total}</span>
                <div className="flex items-center gap-1">
                  <PageLink href={res.page > 1 ? withParams(href, sp, { page: res.page === 2 ? undefined : String(res.page - 1) }) : undefined} label="Previous page"><ChevronLeft className="size-4" /></PageLink>
                  <span className="px-2 tabular-nums">Page {res.page} of {res.pages}</span>
                  <PageLink href={res.page < res.pages ? withParams(href, sp, { page: String(res.page + 1) }) : undefined} label="Next page"><ChevronRight className="size-4" /></PageLink>
                </div>
              </nav>
            )}
          </>
        )}
      </div>
    </RuntimeShell>
  );
}

function PageLink({ href, label, children }: { href?: string; label: string; children: React.ReactNode }) {
  const cls = "size-9 grid place-items-center rounded-lg border border-line-strong bg-white";
  return href
    ? <Link href={href} aria-label={label} className={clsx(cls, "text-ink hover:bg-paper")}>{children}</Link>
    : <span aria-disabled className={clsx(cls, "text-faint opacity-50")}>{children}</span>;
}

function relationOptions(crm: Parameters<typeof recordTitle>[0], moduleKey?: string) {
  const tm = moduleKey ? moduleOf(crm, moduleKey) : undefined;
  if (!tm) return [];
  return listRecords(crm.id, tm.key).slice(0, 200).map((r) => ({ value: r.id, label: recordTitle(crm, tm, r) }));
}
