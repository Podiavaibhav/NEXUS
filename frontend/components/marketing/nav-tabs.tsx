"use client";

import BouncingDotTabs from "@/components/originkit/ui/bouncing-dot-tabs";

export type NavItem = { href: string; label: string };

/**
 * Adapts the Originkit bouncing-dot-tabs for the landing nav: small dot, no
 * demo pointer, real anchors, and the active tab controlled by the parent.
 */
export function NavTabs({
  items,
  active,
  onSelect,
}: {
  items: NavItem[];
  active: number;
  onSelect: (index: number) => void;
}) {
  return (
    <div className="relative h-10 w-[340px]" aria-label="Landing navigation">
      <BouncingDotTabs
        labels={items.map((item) => item.label)}
        hrefs={items.map((item) => item.href)}
        activeIndex={active}
        onSelect={onSelect}
        demo={false}
        background="transparent"
        activeColor="#0e0f1a"
        inactiveColor="#6b6e7d"
        dotColor="#ea580c"
        size={6}
        arc={16}
        speed={90}
        font={{
          fontFamily: "'Switzer', ui-sans-serif, system-ui, sans-serif",
          fontSize: 13,
          fontWeight: 500,
          letterSpacing: "0em",
          lineHeight: 1,
        }}
        advanced={{
          wordGap: 28,
          dotGap: 8,
          dotLead: 8,
          dotYOffset: 0,
          minArc: 7,
          flightMs: 440,
          landMs: 190,
          stretch: 34,
          takeoffSquash: 10,
          landSquash: 16,
          lean: 3,
          pointerSize: 0,
          fadeMs: 80,
        }}
        style={{ minWidth: 0, minHeight: 0, height: 40, background: "transparent" }}
      />
    </div>
  );
}
