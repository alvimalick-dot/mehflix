import { redirect } from "next/navigation";

/** The customer's home is their list of plans. */
export default function HostHome() {
  redirect("/host/plans");
}
