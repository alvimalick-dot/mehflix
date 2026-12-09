"use client";

import { useActionState, useEffect, useState } from "react";
import { enableCity, saveCategory, saveCategoryField, saveEventType, type AdminActionState } from "@/app/actions/admin";
import { Button, Display } from "@/components/ui";
import { cn } from "@/lib/cn";
import { ActionNotice, BoxCheck, BoxInput, BoxSelect, BoxStatic, outlineButton } from "./fields";

type Item = { kind: string; value: string };
type Mode = "category" | "city" | "eventType";

/** Shown in place of catalog controls when the signed-in admin isn't a super admin. */
function Locked({ message }: { message: string }) {
  return (
    <div className="mt-12">
      <ActionNotice tone="error">{message}</ActionNotice>
    </div>
  );
}

export function CatalogList({
  initial,
  live,
  canEdit = true,
  lockedMessage = "Needs super admin: only super admins can change the catalog.",
}: {
  initial: Item[];
  /** Changes go to the API (super admin only). `cities` values are "slug|name|region". */
  live: { cities: { value: string; label: string }[] };
  canEdit?: boolean;
  lockedMessage?: string;
}) {
  const items = initial;
  const cityOptions = live.cities;

  const [mode, setMode] = useState<Mode | null>(null);
  const [name, setName] = useState("");
  const [city, setCity] = useState(cityOptions[0]?.value ?? "");
  const [msg, setMsg] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  const [catState, catAction, catPending] = useActionState(saveCategory, {});
  const [cityState, cityAction, cityPending] = useActionState(enableCity, {});
  const [etState, etAction, etPending] = useActionState(saveEventType, {});
  const pending = catPending || cityPending || etPending;

  // Reflect live results: close the form on success, show the API's message either way.
  function onResult(s: AdminActionState) {
    if (s.error) setMsg({ text: s.error, tone: "error" });
    else if (s.info) {
      setMsg({ text: s.info, tone: "success" });
      setMode(null);
      setName("");
    }
  }
  useEffect(() => onResult(catState), [catState]);
  useEffect(() => onResult(cityState), [cityState]);
  useEffect(() => onResult(etState), [etState]);

  const formAction = mode === "category" ? catAction : mode === "city" ? cityAction : etAction;
  const saveLabel = mode === "category" ? "Save category" : mode === "city" ? "Enable city" : "Save event type";

  return (
    <section aria-labelledby="catalog-list" className="flex flex-col border border-line bg-white p-4 lg:min-h-153">
      <Display as="h2" className="text-xl md:text-[1.6rem]">
        <span id="catalog-list">Categories / Cities / Event types</span>
      </Display>
      <ul className="mt-5 flex flex-col gap-3">
        {items.map((it, i) => (
          <li key={i}>
            <BoxStatic label={it.kind}>{it.value}</BoxStatic>
          </li>
        ))}
      </ul>

      {mode && canEdit && (
        <form
          action={formAction}
          className="mt-5 flex flex-col gap-3 border-t border-line pt-5"
        >
          {mode === "city" ? (
            cityOptions.length ? (
              <BoxSelect id="new-city" name="city" label="City" value={city} onChange={(e) => setCity(e.target.value)}>
                {cityOptions.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </BoxSelect>
            ) : (
              <BoxInput id="new-city" name="city" label="City name" value={city} onChange={(e) => setCity(e.target.value)} autoFocus />
            )
          ) : (
            <BoxInput
              id={mode === "category" ? "new-category" : "new-event-type"}
              name="name"
              label={mode === "category" ? "Category name" : "Event type name"}
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          )}
          <div className="flex gap-3">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : saveLabel}
            </Button>
            <button type="button" className={outlineButton} onClick={() => setMode(null)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {msg && (
        <div className="mt-4">
          <ActionNotice tone={msg.tone}>{msg.text}</ActionNotice>
        </div>
      )}

      {!canEdit ? (
        <Locked message={lockedMessage} />
      ) : (
        !mode && (
          <div className="mt-12 flex flex-wrap gap-3.5">
            <Button onClick={() => setMode("category")} className="min-w-48">
              Add category
            </Button>
            <button
              type="button"
              className={cn(outlineButton, "min-w-45")}
              onClick={() => {
                setCity(cityOptions[0]?.value ?? "");
                setMode("city");
              }}
            >
              Enable a city
            </button>
            {live && (
              <button type="button" className={cn(outlineButton, "min-w-45")} onClick={() => setMode("eventType")}>
                Add event type
              </button>
            )}
          </div>
        )
      )}
    </section>
  );
}

/** Field types the API supports (CategoryFieldDefinition.dataType). */
export const liveFieldTypes = ["Text", "Number", "Yes or no", "Choice list", "Multiple choice"];

export function CustomFieldForm({
  types,
  live,
  canEdit = true,
  lockedMessage = "Needs super admin: only super admins can add category fields.",
}: {
  types: string[];
  /** The field is saved on the chosen category through the API. */
  live: { categories: { id: string; name: string }[] };
  canEdit?: boolean;
  lockedMessage?: string;
}) {
  const [label, setLabel] = useState("");
  const [type, setType] = useState("Number");
  const [msg, setMsg] = useState<{ text: string; tone: "success" | "error" } | null>(null);
  const [state, action, pending] = useActionState(saveCategoryField, {});

  useEffect(() => {
    if (state.error) setMsg({ text: state.error, tone: "error" });
    else if (state.info) {
      setMsg({ text: state.info, tone: "success" });
      setLabel("");
    }
  }, [state]);

  const needsOptions = type === "Choice list" || type === "Multiple choice";

  return (
    <form
      aria-labelledby="custom-field"
      className="flex flex-col border border-line bg-white p-4 lg:min-h-153"
      action={action}
    >
      <Display as="h2" className="text-xl md:text-[1.6rem]">
        <span id="custom-field">Add a custom field</span>
      </Display>
      <div className="mt-5 flex flex-col gap-3">
        <BoxSelect id="field-category" name="categoryId" label="Category" defaultValue={live.categories[0]?.id}>
          {live.categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </BoxSelect>
        <BoxInput id="field-label" name="label" label="Field label" value={label} onChange={(e) => setLabel(e.target.value)} required />
        <BoxSelect id="field-type" name="type" label="Field type" value={type} onChange={(e) => setType(e.target.value)}>
          {types.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </BoxSelect>
        {needsOptions && (
          <BoxInput id="field-options" name="options" label="Choices (separate with commas)" placeholder="Indoor, Outdoor, Both" />
        )}
        <BoxCheck id="field-required" name="isRequired" label="Required" defaultChecked />
      </div>
      {msg && (
        <div className="mt-4">
          <ActionNotice tone={msg.tone}>{msg.text}</ActionNotice>
        </div>
      )}
      {canEdit ? (
        <div className="mt-12">
          <Button type="submit" className="min-w-48" disabled={pending}>
            {pending ? "Saving…" : "Save field"}
          </Button>
        </div>
      ) : (
        <Locked message={lockedMessage} />
      )}
    </form>
  );
}
