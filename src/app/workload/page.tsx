import type { Metadata } from "next";
import { Workload } from "@/components/Workload";

export const metadata: Metadata = { title: "Workload" };

export default function Page() {
  return <Workload />;
}
