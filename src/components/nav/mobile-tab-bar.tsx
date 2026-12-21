"use client";

import { useTranslations } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { cn } from "@/lib/utils";
import { resolveActiveHref } from "@/lib/nav/resolve-active-href";
import { mobileTabItems } from "@/components/nav/mobile-tab-items";

// Bottom tab bar, mobile only (md:hidden — CSS-only gate, never
// useIsMobile(), same hydration-mismatch precedent as
// transaction-mobile-list.tsx). Replaces the sidebar's off-canvas Sheet
// as the real mobile navigation surface — see (app)/layout.tsx, which
// hides SidebarTrigger below `md` so that Sheet never opens on a phone.
// Grid has 5 columns: 2 tabs on the left, an empty spacer in column 3
// where MobileFab docks, and 2 tabs on the right.
export function MobileTabBar() {
  const t = useTranslations("common");
  const pathname = usePathname();

  const activeHref = resolveActiveHref(
    pathname,
    mobileTabItems.map((item) => item.href),
  );

  const leftItems = mobileTabItems.slice(0, 2);
  const rightItems = mobileTabItems.slice(2);

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 grid min-h-17 grid-cols-5 border-t border-border/80 bg-background/90 pt-1.5 pb-[calc(0.625rem+env(safe-area-inset-bottom,0px))] shadow-xs backdrop-blur-md md:hidden"
      aria-label={t("aria.primaryNavigation")}
    >
      {leftItems.map(({ href, labelKey, icon: Icon }) => {
        const isActive = href === activeHref;

        return (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex min-h-11 flex-col items-center justify-center gap-1 py-2 text-muted-foreground transition-transform duration-150 active:scale-95",
              isActive && "font-semibold text-primary",
            )}
          >
            <Icon aria-hidden="true" weight={isActive ? "fill" : "regular"} className="size-5.5" />
            <span className="text-[11px] leading-none tracking-tight">{t(`nav.${labelKey}`)}</span>
          </Link>
        );
      })}

      {/* Spacer column for center-docked MobileFab */}
      <div className="pointer-events-none" aria-hidden="true" />

      {rightItems.map(({ href, labelKey, icon: Icon }) => {
        const isActive = href === activeHref;

        return (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "flex min-h-11 flex-col items-center justify-center gap-1 py-2 text-muted-foreground transition-transform duration-150 active:scale-95",
              isActive && "font-semibold text-primary",
            )}
          >
            <Icon aria-hidden="true" weight={isActive ? "fill" : "regular"} className="size-5.5" />
            <span className="text-[11px] leading-none tracking-tight">{t(`nav.${labelKey}`)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
