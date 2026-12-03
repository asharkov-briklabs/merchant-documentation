import type { ReactNode } from "react";

/**
 * A small sequence diagram for docs pages: who talks to whom, in order.
 *
 * ```mdx
 * <SequenceDiagram
 *   title="A Checkout payment"
 *   actors={["Customer's browser", "Your server", "VINR"]}
 *   steps={[
 *     { from: 1, to: 2, label: "POST /checkout/session" },
 *     { from: 2, to: 1, label: "Session id" },
 *     { at: 1, note: "Fulfil the order" },
 *   ]}
 * />
 * ```
 *
 * `from`/`to`/`at` are zero-based actor indexes. Rendered as plain HTML and CSS
 * with theme tokens, so it follows light and dark mode, stays crisp at any width,
 * reads as text in the Markdown copy of the page, and scrolls sideways on phones.
 */
type Step =
  | { from: number; to: number; label: ReactNode; dashed?: boolean }
  | { at: number; note: ReactNode };

export function SequenceDiagram({
  title,
  actors,
  steps,
}: {
  title?: string;
  actors: string[];
  steps: Step[];
}) {
  const n = actors.length;
  const cols = `repeat(${n}, minmax(0, 1fr))`;
  return (
    <figure className="not-prose my-6 overflow-x-auto rounded-xl border border-fd-border bg-fd-card p-4">
      {title && <figcaption className="mb-3 text-[13px] font-semibold text-fd-foreground">{title}</figcaption>}
      <div className="relative min-w-[560px]" role="img" aria-label={title ?? "Sequence diagram"}>
        {/* lifelines */}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 top-9 grid" style={{ gridTemplateColumns: cols }}>
          {actors.map((a) => (
            <div key={a} className="mx-auto w-px border-l border-dashed border-fd-border" />
          ))}
        </div>
        {/* actors */}
        <div className="relative grid gap-2" style={{ gridTemplateColumns: cols }}>
          {actors.map((a) => (
            <div
              key={a}
              className="mx-auto rounded-md border border-fd-border bg-fd-secondary px-2.5 py-1.5 text-center text-[12px] font-semibold leading-tight text-fd-foreground"
            >
              {a}
            </div>
          ))}
        </div>
        {/* steps */}
        <ol className="relative mt-3 flex list-none flex-col gap-2.5 p-0">
          {steps.map((s, i) => {
            if ("note" in s) {
              return (
                <li key={i} className="grid" style={{ gridTemplateColumns: cols }}>
                  <div
                    className="mx-auto max-w-[95%] rounded-md border border-fd-primary/30 bg-fd-primary/10 px-2 py-1 text-center text-[11.5px] leading-snug text-fd-foreground"
                    style={{ gridColumn: `${s.at + 1} / span 1` }}
                  >
                    {s.note}
                  </div>
                </li>
              );
            }
            const lo = Math.min(s.from, s.to);
            const hi = Math.max(s.from, s.to);
            const span = hi - lo + 1;
            const inset = `${50 / span}%`;
            const right = s.to > s.from;
            return (
              <li key={i} className="grid" style={{ gridTemplateColumns: cols }}>
                <div className="relative pt-4" style={{ gridColumn: `${lo + 1} / span ${span}` }}>
                  <div
                    className="absolute top-0 truncate px-2 text-center text-[11.5px] leading-4 text-fd-foreground"
                    style={{ left: inset, right: inset }}
                    title={typeof s.label === "string" ? s.label : undefined}
                  >
                    <span className="mr-1 font-mono text-[10px] text-fd-muted-foreground">{i + 1}</span>
                    {s.label}
                  </div>
                  <div className="relative h-2" style={{ marginLeft: inset, marginRight: inset }}>
                    <div
                      className={[
                        "absolute inset-x-0 top-1/2 -translate-y-1/2 border-t-[1.5px] border-fd-primary",
                        s.dashed ? "border-dashed" : "",
                      ].join(" ")}
                    />
                    <div
                      className={[
                        "absolute top-1/2 h-0 w-0 -translate-y-1/2 border-y-[5px] border-y-transparent",
                        right ? "right-0 border-l-[7px] border-l-fd-primary" : "left-0 border-r-[7px] border-r-fd-primary",
                      ].join(" ")}
                    />
                  </div>
                </div>
              </li>
            );
          })}
        </ol>
      </div>
    </figure>
  );
}
