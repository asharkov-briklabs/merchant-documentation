"use client";

import { DynamicCodeBlock } from "fumadocs-ui/components/dynamic-codeblock";
import { Tab, Tabs } from "fumadocs-ui/components/tabs";

/**
 * `<ApiExample>` for guide pages.
 *
 * In the API reference the same tag feeds the sticky code rail. Guide pages
 * have no rail, so here the sample renders inline: a titled block with one tab
 * per language and the response underneath. Pages can therefore move between
 * the reference and the guides without changing their MDX.
 */
const LANG_LABEL: Record<string, string> = {
  curl: "cURL",
  node: "Node.js",
  python: "Python",
  php: "PHP",
  java: "Java",
  dotnet: ".NET",
};
const LANG_SHIKI: Record<string, string> = {
  curl: "bash",
  node: "js",
  python: "python",
  php: "php",
  java: "java",
  dotnet: "csharp",
};

interface InlineExampleProps {
  id?: string;
  title?: string;
  method?: string;
  path?: string;
  request?: Record<string, string | undefined>;
  response?: string;
}

export function InlineExample({ id, title, method, path, request, response }: InlineExampleProps) {
  const langs = Object.entries(request ?? {}).filter((e): e is [string, string] => Boolean(e[1]));
  return (
    <div id={id} className="not-prose my-6 scroll-mt-28">
      {(title || path) && (
        <div className="mb-2 flex flex-wrap items-center gap-2 text-[13px]">
          {title && <span className="font-semibold text-fd-foreground">{title}</span>}
          {path && (
            <code className="rounded bg-fd-muted px-1.5 py-0.5 font-mono text-[12px] text-fd-muted-foreground">
              {method ? `${method} ` : ""}
              {path}
            </code>
          )}
        </div>
      )}
      {langs.length > 1 ? (
        <Tabs items={langs.map(([k]) => LANG_LABEL[k] ?? k)}>
          {langs.map(([k, code]) => (
            <Tab key={k} value={LANG_LABEL[k] ?? k}>
              <DynamicCodeBlock lang={LANG_SHIKI[k] ?? "bash"} code={code} />
            </Tab>
          ))}
        </Tabs>
      ) : langs.length === 1 ? (
        <DynamicCodeBlock lang={LANG_SHIKI[langs[0][0]] ?? "bash"} code={langs[0][1]} />
      ) : null}
      {response && (
        <>
          <div className="mb-1 mt-3 text-[12px] font-medium uppercase tracking-wide text-fd-muted-foreground">
            Response
          </div>
          <DynamicCodeBlock lang="json" code={response} />
        </>
      )}
    </div>
  );
}
