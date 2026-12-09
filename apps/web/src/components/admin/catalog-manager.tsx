"use client";

import { useState } from "react";
import { Button, Display } from "@/components/ui";
import { cn } from "@/lib/cn";
import { ActionNotice, BoxCheck, BoxInput, BoxSelect, BoxStatic, outlineButton } from "./fields";

type Item = { kind: string; value: string };

export function CatalogList({ initial, cities }: { initial: Item[]; cities: string[] }) {
  const [items, setItems] = useState(initial);
  const [mode, setMode] = useState<"category" | "city" | null>(null);
  const [name, setName] = useState("");
  const [city, setCity] = useState(cities[0] ?? "");
  const [msg, setMsg] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  function save() {
    if (mode === "category") {
      if (!name.trim()) return setMsg({ text: "Enter a category name.", tone: "error" });
      setItems((xs) => [...xs, { kind: "Category", value: `${name.trim()} · Enabled` }]);
      setMsg({ text: `Added ${name.trim()}. Vendors can choose it on their listing.`, tone: "success" });
      setName("");
    } else if (mode === "city") {
      setItems((xs) => [...xs, { kind: "City", value: `${city} · Enabled` }]);
      setMsg({ text: `Enabled ${city}. Customers can search vendors there.`, tone: "success" });
    }
    setMode(null);
  }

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

      {mode && (
        <div className="mt-5 flex flex-col gap-3 border-t border-line pt-5">
          {mode === "category" ? (
            <BoxInput id="new-category" label="Category name" value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          ) : (
            <BoxSelect id="new-city" label="City" value={city} onChange={(e) => setCity(e.target.value)}>
              {cities.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </BoxSelect>
          )}
          <div className="flex gap-3">
            <Button onClick={save}>{mode === "category" ? "Save category" : "Enable city"}</Button>
            <button type="button" className={outlineButton} onClick={() => setMode(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {msg && (
        <div className="mt-4">
          <ActionNotice tone={msg.tone}>{msg.text}</ActionNotice>
        </div>
      )}

      {!mode && (
        <div className="mt-12 flex flex-wrap gap-3.5">
          <Button onClick={() => setMode("category")} className="min-w-48">
            Add category
          </Button>
          <button type="button" className={cn(outlineButton, "min-w-45")} onClick={() => setMode("city")}>
            Enable a city
          </button>
        </div>
      )}
    </section>
  );
}

export function CustomFieldForm({ types }: { types: string[] }) {
  const [label, setLabel] = useState("Outdoor capacity");
  const [type, setType] = useState("Number");
  const [msg, setMsg] = useState<{ text: string; tone: "success" | "error" } | null>(null);

  return (
    <form
      aria-labelledby="custom-field"
      className="flex flex-col border border-line bg-white p-4 lg:min-h-153"
      onSubmit={(e) => {
        e.preventDefault();
        if (!label.trim()) return setMsg({ text: "Enter a field label.", tone: "error" });
        setMsg({ text: `Saved “${label.trim()}” (${type.toLowerCase()}). It appears on vendor listings now.`, tone: "success" });
      }}
    >
      <Display as="h2" className="text-xl md:text-[1.6rem]">
        <span id="custom-field">Add a custom field</span>
      </Display>
      <div className="mt-5 flex flex-col gap-3">
        <BoxInput id="field-label" label="Field label" value={label} onChange={(e) => setLabel(e.target.value)} required />
        <BoxSelect id="field-type" label="Field type" value={type} onChange={(e) => setType(e.target.value)}>
          {types.map((t) => (
            <option key={t}>{t}</option>
          ))}
        </BoxSelect>
        <BoxCheck id="field-required" label="Required" defaultChecked />
        <BoxCheck id="field-filterable" label="Filterable" defaultChecked />
      </div>
      {msg && (
        <div className="mt-4">
          <ActionNotice tone={msg.tone}>{msg.text}</ActionNotice>
        </div>
      )}
      <div className="mt-12">
        <Button type="submit" className="min-w-48">
          Save field
        </Button>
      </div>
    </form>
  );
}
