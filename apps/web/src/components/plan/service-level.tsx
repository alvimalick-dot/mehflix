import { pkr } from "@/lib/cn";

/** What each level includes; shown when sending a plan and when switching. */
export function ServiceLevelOptions({ feeMinor, current }: { feeMinor: string | null; current: "standard" | "managed" }) {
  const fee = feeMinor === null ? null : pkr(Math.round(Number(feeMinor) / 100));
  return (
    <fieldset className="grid gap-3">
      <legend className="mb-1 text-sm font-bold">How much should Mehflix handle?</legend>
      <label className="flex cursor-pointer gap-3 border-[1.5px] border-ink bg-white p-3 has-[:checked]:bg-rev-yellow">
        <input type="radio" name="serviceLevel" value="standard" defaultChecked={current === "standard"} className="mt-1" />
        <span>
          <strong>Standard: no extra charge</strong>
          <span className="block text-sm">
            A Mehflix planner books your vendors at their own price or lower. After you pay the booking amount you get each
            vendor’s contact and deal with them directly.
          </span>
        </span>
      </label>
      <label className="flex cursor-pointer gap-3 border-[1.5px] border-ink bg-white p-3 has-[:checked]:bg-rev-yellow">
        <input type="radio" name="serviceLevel" value="managed" defaultChecked={current === "managed"} disabled={fee === null} className="mt-1" />
        <span>
          <strong>Full management{fee ? `: ${fee}` : ""}</strong>
          <span className="block text-sm">
            {fee === null
              ? "Not available right now."
              : "Everything above, plus a Mehflix event manager who handles the vendors for you and runs the day. The fee is paid with the booking amount."}
          </span>
        </span>
      </label>
    </fieldset>
  );
}
