import { cn } from "@/lib/cn";

/* Boxed admin fields: small muted label inside a light box, value below (z7 boards). */

const box =
  "flex flex-col border border-line bg-white px-3 py-2.5 focus-within:border-ink focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-gel";
const labelCls = "text-xs font-bold text-muted";
const control = "mt-0.5 w-full bg-transparent text-[15px] text-ink outline-none tnum placeholder:text-muted";

export const dangerButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-ctl bg-error px-6 text-sm font-bold whitespace-nowrap text-white hover:bg-[#a82020] disabled:cursor-not-allowed disabled:bg-line disabled:text-muted";

/** Thin-bordered white button used across the admin boards (Filter, Previous, Request more info…). */
export const outlineButton =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-ctl border border-line bg-white px-5 text-sm font-bold whitespace-nowrap text-ink hover:border-ink disabled:cursor-not-allowed disabled:text-muted disabled:hover:border-line";

export function BoxStatic({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("border border-line bg-white px-3 py-2.5", className)}>
      <div className={labelCls}>{label}</div>
      <div className="mt-0.5 text-[15px] text-ink tnum">{children}</div>
    </div>
  );
}

export function BoxInput({
  id,
  label,
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { id: string; label: string }) {
  return (
    <div className={cn(box, className)}>
      <label htmlFor={id} className={labelCls}>
        {label}
      </label>
      <input id={id} className={cn(control, "min-h-7")} {...props} />
    </div>
  );
}

export function BoxTextarea({
  id,
  label,
  className,
  ...props
}: React.TextareaHTMLAttributes<HTMLTextAreaElement> & { id: string; label: string }) {
  return (
    <div className={cn(box, className)}>
      <label htmlFor={id} className={labelCls}>
        {label}
      </label>
      <textarea id={id} rows={2} className={cn(control, "resize-y")} {...props} />
    </div>
  );
}

export function BoxSelect({
  id,
  label,
  className,
  children,
  ...props
}: React.SelectHTMLAttributes<HTMLSelectElement> & { id: string; label: string }) {
  return (
    <div className={cn(box, "relative", className)}>
      <label htmlFor={id} className={labelCls}>
        {label}
      </label>
      <select id={id} className={cn(control, "min-h-7 cursor-pointer appearance-none pr-6")} {...props}>
        {children}
      </select>
      <span aria-hidden className="pointer-events-none absolute bottom-3 right-3 text-xs">
        ⌄
      </span>
    </div>
  );
}

export function BoxCheck({
  id,
  label,
  text = "Yes",
  className,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { id: string; label: string; text?: string }) {
  return (
    <div className={cn(box, className)}>
      <span className={labelCls} id={`${id}-label`}>
        {label}
      </span>
      <label htmlFor={id} className="mt-0.5 flex min-h-7 cursor-pointer items-center gap-2 text-[15px]">
        <input id={id} type="checkbox" aria-labelledby={`${id}-label ${id}-text`} className="h-4 w-4 accent-ink" {...props} />
        <span id={`${id}-text`}>{text}</span>
      </label>
    </div>
  );
}

/** Status / confirmation line shown after an admin action. */
export function ActionNotice({ children, tone = "success" }: { children: React.ReactNode; tone?: "success" | "error" }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "border-l-[3px] bg-white px-3 py-2.5 text-sm font-bold",
        tone === "error" ? "border-error text-error" : "border-success text-ink",
      )}
    >
      {children}
    </p>
  );
}
