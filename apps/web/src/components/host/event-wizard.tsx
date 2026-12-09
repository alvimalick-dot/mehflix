"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { startTransition, useActionState, useEffect, useId, useMemo, useRef, useState } from "react";
import { createEventFromWizard } from "@/app/actions/host";
import { Breadcrumb, Button, Display, buttonClass } from "@/components/ui";
import { daysBetween, parseDateRange } from "@/lib/api/host-format";
import { cn, pkr } from "@/lib/cn";

export type WizardOption = { value: string; label: string; description?: string };

const STEPS = [
  { key: "type", plan: "Type", title: "What are you planning?", mobile: "What are you planning?" },
  { key: "name", plan: "Name & city", title: "Give your event a name", mobile: "Give it a name" },
  { key: "schedule", plan: "Schedule", title: "Build the event schedule", mobile: "Set your schedule" },
  { key: "scale", plan: "Guests & budget", title: "Set the scale", mobile: "Set the scale" },
  { key: "notes", plan: "Notes", title: "Share the final details", mobile: "Share the details" },
] as const;

const LAST = STEPS.length - 1;

type Session = { id: number; name: string; day: string; time: string };

/* Boxed field: small label above a borderless control, as in the boards. */
function Box({
  label,
  htmlFor,
  className,
  children,
}: {
  label: React.ReactNode;
  htmlFor?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "border border-line bg-white px-3 py-2.5 focus-within:border-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gel",
        className,
      )}
    >
      <label htmlFor={htmlFor} className="block text-xs font-bold text-muted">
        {label}
      </label>
      <div className="mt-0.5">{children}</div>
    </div>
  );
}

const bareBase = "min-h-9 bg-transparent text-base text-ink outline-none placeholder:text-muted tnum";
const bare = cn(bareBase, "w-full");

export function EventWizard({
  initialStep = 0,
  eventTypes,
  cities,
}: {
  initialStep?: number;
  /** Event types from the API (`value` = type code). */
  eventTypes: WizardOption[];
  /** Cities from the API (`value` = city slug). */
  cities: WizardOption[];
}) {
  const router = useRouter();
  const uid = useId();
  const [step, setStep] = useState(Math.min(Math.max(initialStep, 0), LAST));
  const [type, setType] = useState("");
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  const [dates, setDates] = useState("");
  const [sessions, setSessions] = useState<Session[]>([{ id: 1, name: "", day: "", time: "" }]);
  const [guests, setGuests] = useState("");
  const [budgetMax, setBudgetMax] = useState(0);
  const [vendorNotes, setVendorNotes] = useState("");
  const [access, setAccess] = useState("");
  const [stepError, setStepError] = useState<string>();
  const [state, submitPlan, submitting] = useActionState(createEventFromWizard, {});
  const headingRef = useRef<HTMLHeadingElement>(null);
  const firstRender = useRef(true);

  const budgetMin = budgetMax > 0 ? Math.round((budgetMax * (2 / 3)) / 50000) * 50000 : 0;

  // Session day options follow the date range typed in step 3.
  const dayOptions = useMemo(() => {
    const r = parseDateRange(dates);
    return r && r.end >= r.start ? daysBetween(r.start, r.end) : [];
  }, [dates]);
  const daySelectOptions = dayOptions.map((d) => d.label);

  // Keep ?step=N in the URL so every step is linkable; move focus to the new heading.
  useEffect(() => {
    const url = new URL(window.location.href);
    url.searchParams.set("step", String(step + 1));
    window.history.replaceState(null, "", url.toString());
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus();
  }, [step]);

  const s = STEPS[step]!;
  const stepLabel = step < LAST ? `Step ${step + 1} of 4` : "Optional notes";
  const primaryLabel = step === 3 ? "Generate run sheet" : step === LAST ? "Create event" : "Continue";

  function next(e: React.FormEvent) {
    e.preventDefault();
    const missing =
      step === 0 && !type ? "Choose what you’re planning." : step === 1 && name.trim().length < 2 ? "Give your event a name." : undefined;
    setStepError(missing);
    if (missing) return;
    if (step < LAST) {
      setStep(step + 1);
      return;
    }
    const fd = new FormData();
    fd.set(
      "plan",
      JSON.stringify({
        type,
        name,
        city,
        dates,
        sessions: sessions.map((x) => ({
          name: x.name,
          day: dayOptions.find((d) => d.label === x.day)?.iso ?? x.day,
          time: x.time,
        })),
        guests,
        budgetMin,
        budgetMax,
        vendorNotes,
        access,
      }),
    );
    startTransition(() => submitPlan(fd));
  }

  function back() {
    if (step === 0) router.push("/host/events");
    else setStep(step - 1);
  }

  function addSession() {
    setSessions((prev) => [...prev, { id: Date.now(), name: "", day: daySelectOptions[0] ?? "", time: "" }]);
  }

  function updateSession(id: number, patch: Partial<Session>) {
    setSessions((prev) => prev.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  }

  return (
    <div>
      {/* Mobile top bar */}
      <div className="mb-4 flex items-center gap-2 sm:hidden">
        <button type="button" onClick={back} className="flex min-h-11 min-w-11 items-center justify-center text-xl" aria-label="Back">
          <span aria-hidden>‹</span>
        </button>
        <span className="text-sm font-bold">Create an event</span>
      </div>

      <Breadcrumb
        items={[{ label: "My events", href: "/host/events" }, { label: "Create event" }]}
        className="mb-4 hidden sm:block"
      />
      <p className="mb-4 inline-block bg-rev-blue px-6 py-2 text-xs font-bold tnum sm:hidden">{stepLabel}</p>

      <Display className="text-[2rem] leading-tight outline-none md:text-[3rem]">
        <span ref={headingRef} tabIndex={-1} className="outline-none">
          <span className="sm:hidden">{s.mobile}</span>
          <span className="hidden sm:inline">{s.title}</span>
        </span>
      </Display>
      <p className="mt-2 hidden text-lg text-muted tnum sm:block">
        {step < LAST ? (
          <>
            {stepLabel} <span aria-hidden className="px-1.5">·</span> Create an event
          </>
        ) : (
          "Optional notes · Your run sheet"
        )}
      </p>

      {/* Mobile progress dots */}
      <ol className="mt-5 flex gap-4 sm:hidden" aria-label="Progress">
        {STEPS.slice(0, step === LAST ? STEPS.length : 4).map((x, i) => (
          <li key={x.key}>
            <span
              aria-hidden
              className={cn("block h-3 w-3 rounded-full border border-muted", i <= step ? "bg-muted" : "bg-transparent")}
            />
            <span className="sr-only">
              {x.plan}: {i < step ? "done" : i === step ? "current step" : "to do"}
            </span>
          </li>
        ))}
      </ol>

      <div className="mt-8 grid items-start gap-6 lg:grid-cols-[1fr_368px]">
        <form
          onSubmit={next}
          className="flex flex-col pb-24 sm:min-h-155 sm:border sm:border-line sm:bg-white sm:p-6 sm:pb-6"
          aria-label={s.title}
        >
          <div className="flex flex-col gap-4">
            {step === 0 && (
              <fieldset className="flex flex-col gap-4">
                <legend className="sr-only">Event type</legend>
                {eventTypes.length === 0 && (
                  <p className="text-muted">Event types couldn’t be loaded. Reload the page to try again.</p>
                )}
                {eventTypes.map((t) => (
                  <label
                    key={t.value}
                    className="flex min-h-16 cursor-pointer flex-col gap-1 border border-line bg-white px-3 py-2.5 has-checked:border-[1.5px] has-checked:border-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-gel"
                  >
                    <input
                      type="radio"
                      name="type"
                      value={t.value}
                      checked={type === t.value}
                      onChange={() => setType(t.value)}
                      className="sr-only"
                    />
                    <span className="flex items-center gap-2 text-xs font-bold text-muted">
                      <span
                        aria-hidden
                        className={cn(
                          "h-3 w-3 rounded-full border-[1.5px] border-ink",
                          type === t.value ? "bg-ink" : "bg-white",
                        )}
                      />
                      {t.label}
                    </span>
                    {t.description && <span>{t.description}</span>}
                  </label>
                ))}
              </fieldset>
            )}

            {step === 1 && (
              <>
                <Box label="Event name" htmlFor={`${uid}-name`}>
                  <input
                    id={`${uid}-name`}
                    className={bare}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Ayesha’s mehndi, Annual sales dinner"
                    required
                    autoComplete="off"
                  />
                </Box>
                <Box label="City" htmlFor={`${uid}-city`}>
                  <select id={`${uid}-city`} className={cn(bare, "cursor-pointer")} value={city} onChange={(e) => setCity(e.target.value)}>
                    <option value="">Choose a city</option>
                    {cities.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </Box>
              </>
            )}

            {step === 2 && (
              <>
                <Box label="Date range" htmlFor={`${uid}-dates`}>
                  <input
                    id={`${uid}-dates`}
                    className={bare}
                    value={dates}
                    placeholder="e.g. 18–19 February 2027"
                    onChange={(e) => setDates(e.target.value)}
                  />
                </Box>
                {sessions.map((x, i) => (
                  <div key={x.id} className="border border-line bg-white px-3 py-2.5 focus-within:border-ink">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor={`${uid}-s${x.id}-name`} className="text-xs font-bold text-muted">
                        Session {i + 1}
                      </label>
                      {sessions.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setSessions((p) => p.filter((y) => y.id !== x.id))}
                          className="min-h-8 px-2 text-xs font-bold text-muted hover:text-ink hover:underline"
                          aria-label={`Remove session ${i + 1}${x.name ? `, ${x.name}` : ""}`}
                        >
                          Remove
                        </button>
                      )}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                      <input
                        id={`${uid}-s${x.id}-name`}
                        className={cn(bareBase, "min-w-40 flex-1")}
                        placeholder="Session name"
                        value={x.name}
                        onChange={(e) => updateSession(x.id, { name: e.target.value })}
                      />
                      <label className="sr-only" htmlFor={`${uid}-s${x.id}-day`}>
                        Session {i + 1} day
                      </label>
                      <select
                        id={`${uid}-s${x.id}-day`}
                        className={cn(bareBase, "w-auto cursor-pointer pr-1")}
                        value={x.day}
                        onChange={(e) => updateSession(x.id, { day: e.target.value })}
                      >
                        {!daySelectOptions.includes(x.day) && <option value={x.day}>{x.day || "First day"}</option>}
                        {daySelectOptions.map((d) => (
                          <option key={d}>{d}</option>
                        ))}
                      </select>
                      <label className="sr-only" htmlFor={`${uid}-s${x.id}-time`}>
                        Session {i + 1} start time
                      </label>
                      <input
                        id={`${uid}-s${x.id}-time`}
                        type="time"
                        className={cn(bareBase, "w-auto")}
                        value={x.time}
                        onChange={(e) => updateSession(x.id, { time: e.target.value })}
                      />
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  onClick={addSession}
                  className="flex min-h-16 flex-col items-start justify-center border border-dashed border-ink/50 bg-white px-3 py-2.5 text-left hover:border-ink"
                >
                  <span className="text-xs font-bold text-muted">+ Add session</span>
                  <span>Add another time slot</span>
                </button>
              </>
            )}

            {step === 3 && (
              <>
                <Box label="Expected guests" htmlFor={`${uid}-guests`}>
                  <input
                    id={`${uid}-guests`}
                    className={bare}
                    inputMode="numeric"
                    placeholder="e.g. 150"
                    value={guests}
                    onChange={(e) => setGuests(e.target.value.replace(/\D/g, ""))}
                  />
                </Box>
                <div className="border border-line bg-white px-3 py-2.5">
                  <p className="text-xs font-bold text-muted" id={`${uid}-budget-label`}>
                    Budget
                  </p>
                  <p className="mt-0.5 min-h-9 leading-9 tnum" aria-live="polite">
                    {budgetMax > 0 ? `${pkr(budgetMin)} – ${budgetMax.toLocaleString("en-PK")}` : "Not set"}
                  </p>
                </div>
                <Box label="Budget slider" htmlFor={`${uid}-budget`}>
                  <input
                    id={`${uid}-budget`}
                    type="range"
                    min={0}
                    max={5000000}
                    step={50000}
                    value={budgetMax}
                    onChange={(e) => setBudgetMax(Number(e.target.value))}
                    aria-valuetext={budgetMax > 0 ? `Up to ${pkr(budgetMax)}` : "Budget not set"}
                    className="h-9 w-full cursor-pointer accent-ink"
                  />
                </Box>
              </>
            )}

            {step === 4 && (
              <>
                <Box label="Notes for vendors" htmlFor={`${uid}-notes`}>
                  <textarea
                    id={`${uid}-notes`}
                    rows={2}
                    className={cn(bare, "resize-y py-1")}
                    value={vendorNotes}
                    placeholder="Theme, setup, anything vendors should know"
                    onChange={(e) => setVendorNotes(e.target.value)}
                  />
                </Box>
                <Box label="Accessibility" htmlFor={`${uid}-access`}>
                  <textarea
                    id={`${uid}-access`}
                    rows={2}
                    className={cn(bare, "resize-y py-1")}
                    value={access}
                    placeholder="Step-free access, seating needs"
                    onChange={(e) => setAccess(e.target.value)}
                  />
                </Box>
              </>
            )}
          </div>

          {(stepError ?? state.error) && (
            <p role="alert" className="mt-6 text-sm font-bold text-error">
              {stepError ?? state.error}
            </p>
          )}

          {/* Desktop actions */}
          <div className="mt-auto hidden items-center justify-between gap-4 pt-10 sm:flex">
            {step === 0 ? (
              <Link href="/host/events" className={buttonClass("secondary", "md", "w-32 border border-line")}>
                Back
              </Link>
            ) : (
              <Button type="button" variant="secondary" onClick={back} className="w-32 border border-line">
                Back
              </Button>
            )}
            <Button type="submit" className="w-52" loading={submitting}>
              {primaryLabel}
            </Button>
          </div>

          {/* Mobile sticky action */}
          <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white p-4 sm:hidden">
            <Button type="submit" size="lg" className="w-full" loading={submitting}>
              {primaryLabel}
            </Button>
          </div>
        </form>

        {/* Plan panel */}
        <aside className="hidden bg-ink p-5 text-white sm:block lg:min-h-92.5" aria-labelledby={`${uid}-plan`}>
          <Display as="h2" className="text-[1.75rem] text-white">
            <span id={`${uid}-plan`}>Your event plan</span>
          </Display>
          <p className="mt-4 text-white/85">
            Add the details vendors need to quote accurately. You can update the plan as your event takes shape.
          </p>
          <ol className="mt-10 flex flex-col gap-1">
            {STEPS.map((x, i) => {
              const state = i < step ? "done" : i === step ? "current" : "todo";
              return (
                <li key={x.key}>
                  <button
                    type="button"
                    disabled={i > step}
                    onClick={() => setStep(i)}
                    aria-current={state === "current" ? "step" : undefined}
                    className={cn(
                      "flex min-h-8 items-center gap-2.5 font-bold disabled:cursor-default",
                      state === "current" ? "text-rev-blue" : "text-white",
                      state === "done" && "hover:underline",
                    )}
                  >
                    <span
                      aria-hidden
                      className={cn(
                        "h-3 w-3 rounded-full",
                        state === "done" && "bg-white",
                        state === "current" && "bg-rev-blue",
                        state === "todo" && "border border-white",
                      )}
                    />
                    {x.plan}
                    <span className="sr-only">{state === "done" ? ", done" : state === "current" ? ", current step" : ", to do"}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </aside>
      </div>
    </div>
  );
}
