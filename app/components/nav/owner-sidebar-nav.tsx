"use client";

import Link from "next/link";
import { useT } from "@/app/components/misc/locale";
import { OWNER_NAV_ITEMS } from "@/lib/nav";
import { filterMenuItems } from "@/lib/nav-permissions";
import { localizedMenuItem } from "@/lib/nav-i18n";
import { sectionHref } from "@/lib/nav-path";
import { NavIcon } from "@/app/components/icons/icon-set";
import type { Section } from "@/lib/nav";

type OwnerSidebarNavProps = {
  section: Section;
  counts: Partial<Record<Section, number>>;
  collapsed: boolean;
  pathPrefix: string;
  permissions: readonly string[];
};

function itemBadge(section: Section, counts: Partial<Record<Section, number>>): string {
  const count = counts[section];
  return section === "overview" || count === undefined ? "" : String(count);
}

export function OwnerSidebarNav({ section, counts, collapsed, pathPrefix, permissions }: OwnerSidebarNavProps) {
  const t = useT();
  const navItems = filterMenuItems(OWNER_NAV_ITEMS, permissions, "owner");

  return (
    <nav className="nav nav-owner" aria-label="Fleet owner">
      <div className="nav-block">
        {navItems.map((item) => {
          const navItem = localizedMenuItem(item.id, t);
          const badge = itemBadge(item.id, counts);
          const href = sectionHref(pathPrefix, item.id);
          const active = section === item.id;

          return (
            <Link
              key={item.id}
              href={href}
              className={`nav-item${active ? " active" : ""}`}
              aria-current={active ? "page" : undefined}
              title={collapsed ? navItem.label : undefined}
            >
              <span className="nav-icon-wrap" aria-hidden="true">
                <NavIcon section={item.id} className="nav-icon" size={18} />
                {collapsed && badge ? <span className="nav-dot">{badge}</span> : null}
              </span>
              <span className="nav-label">{navItem.label}</span>
              {!collapsed && badge ? <span className="nav-count">{badge}</span> : null}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}