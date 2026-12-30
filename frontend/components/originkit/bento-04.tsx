import "./post.css";
import "./fonts-local.css";
/* eslint-disable */
import LedgerBento from "@/components/originkit/ui/bento-04/ledger-bento-content";

export default function LedgerBentoSection() {
  return (
    // The section takes its height from its parent.
    <div className="h-dvh w-full">
      <LedgerBento />
    </div>
  );
}
