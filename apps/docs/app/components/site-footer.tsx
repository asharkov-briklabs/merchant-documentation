import Link from "next/link";
import { VinrWordmark } from "./vinr-wordmark";
import type { getTranslations } from "@/lib/translations";

interface SiteFooterProps {
  t: ReturnType<typeof getTranslations>;
}

export function SiteFooter({ t }: SiteFooterProps) {
  return (
    <footer className="bg-vinr-900 px-10">
      <div className="mx-auto max-w-[1200px]">
        <div className="flex flex-col gap-10 py-12 md:flex-row md:items-start md:justify-between md:gap-16">
          <div className="shrink-0">
            <VinrWordmark height={16} fill="#F7FDFC" />
            <p className="mt-2.5 max-w-[220px] text-xs leading-[1.5] text-white/40">
              {t.footerTagline}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-x-10 gap-y-8 sm:grid-cols-4 md:flex md:gap-16">
            <div>
              <h4 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-white/45">
                {t.documentation}
              </h4>
              <Link href="/docs/get-started" className="mb-2 block text-[12px] text-white/55 transition-colors hover:text-vinr-50">
                Get started
              </Link>
              <Link href="/docs/payments/online" className="mb-2 block text-[12px] text-white/55 transition-colors hover:text-vinr-50">
                Online payments
              </Link>
              <Link href="/docs/payments/in-person" className="mb-2 block text-[12px] text-white/55 transition-colors hover:text-vinr-50">
                In-person payments
              </Link>
              <Link href="/docs/get-started/business" className="mb-2 block text-[12px] text-white/55 transition-colors hover:text-vinr-50">
                For business owners
              </Link>
            </div>

            <div>
              <h4 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-white/45">
                {t.resources}
              </h4>
              <Link href="/api-reference" className="mb-2 block text-[12px] text-white/55 transition-colors hover:text-vinr-50">
                {t.apiReference}
              </Link>
              <Link href="/api-reference/tools" className="mb-2 block text-[12px] text-white/55 transition-colors hover:text-vinr-50">
                Developer tools
              </Link>
              <Link href="/ask" className="mb-2 block text-[12px] text-white/55 transition-colors hover:text-vinr-50">
                {t.aiAssistant}
              </Link>
              <a href="/llms.txt" className="mb-2 block text-[12px] text-white/55 transition-colors hover:text-vinr-50">
                llms.txt
              </a>
            </div>

            <div>
              <h4 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-white/45">
                {t.company}
              </h4>
              <a href="https://vinr.com" target="_blank" rel="noopener noreferrer" className="mb-2 block text-[12px] text-white/55 transition-colors hover:text-vinr-50">
                vinr.com
              </a>
              <a href="https://id.vinr.com/" target="_blank" rel="noopener noreferrer" className="mb-2 block text-[12px] text-white/55 transition-colors hover:text-vinr-50">
                Dashboard
              </a>
            </div>

            <div>
              <h4 className="mb-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-white/45">
                Support
              </h4>
              <Link href="/docs/support" className="mb-2 block text-[12px] text-white/55 transition-colors hover:text-vinr-50">
                Contact support
              </Link>
              <Link href="/ask" className="mb-2 block text-[12px] text-white/55 transition-colors hover:text-vinr-50">
                Ask the AI assistant
              </Link>
              <Link href="/docs/developers/troubleshooting" className="mb-2 block text-[12px] text-white/55 transition-colors hover:text-vinr-50">
                {t.troubleshooting}
              </Link>
              <Link href="/docs/developers/changelog" className="mb-2 block text-[12px] text-white/55 transition-colors hover:text-vinr-50">
                Changelog
              </Link>
            </div>
          </div>
        </div>

        <div className="border-t border-white/[0.07] pb-8 pt-6">
          <span className="font-mono text-[11px] text-white/30">{t.footerCopy}</span>
        </div>
      </div>
    </footer>
  );
}
