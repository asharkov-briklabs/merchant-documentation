/**
 * Status label for a page whose capability the business has confirmed but whose
 * exact fields, limits and Dashboard paths engineering has not yet reviewed.
 *
 * One line beside the page content, in the manner of Stripe's "Preview" labels —
 * not a page-wide banner. Verified pages carry no label; unverified pages are
 * not published at all (they live in notes/parked until confirmed).
 *
 * The question ids that gate the page stay in its frontmatter (`questions`) for
 * the docs team; they are exposed as a data attribute, not shown to readers.
 */
export function VerificationBanner({
  status,
  questions,
}: {
  status: "unverified" | "confirmed";
  questions?: string[];
}) {
  const pending = status === "unverified";
  return (
    <p
      role="note"
      data-questions={(questions ?? []).join(" ") || undefined}
      className="not-prose mb-5 flex flex-wrap items-center gap-2 text-[13px] leading-[1.5] text-fd-muted-foreground"
    >
      <span
        className={[
          "rounded border px-1.5 py-px text-[10px] font-semibold uppercase tracking-wide",
          pending ? "border-yellow/50 text-yellow" : "border-blue-500/50 text-blue-500",
        ].join(" ")}
      >
        {pending ? "Draft" : "Confirmed"}
      </span>
      {pending
        ? "Draft page: details are still being checked."
        : "Available on VINR. Exact field names, limits and Dashboard paths on this page are being finalised."}
    </p>
  );
}
