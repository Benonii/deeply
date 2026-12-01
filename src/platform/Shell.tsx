import { BookOpen, CircleUser, Menu, MessageSquare, Plus } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type React from 'react';
import { useQuery } from 'convex/react';
import { anyApi } from 'convex/server';
import { Link } from '@farm.js/core/client';
import { usePathname } from '@farm.js/core/navigation';
import type { Brand } from '../../convex/lib/courseSchema';
import { AccountButton } from '../account';
import { CodeDrawer } from '../engine/CodeDrawer';
import { Toaster } from '../engine/kit';
import { useColorScheme } from '../engine/colorScheme';
import { DEEPLY_BRAND, isLight, readSchemeBrand, readThemedStyle, useBrandFonts } from '../engine/theme';
import { useConvexClient } from './convexClient';

import type { OwnedCourseSummary } from '../types';

export function Wordmark() {
  return (
    <Link href="/" className="brand" aria-label="Deeply home">
      <svg width="22" height="22" viewBox="0 0 32 32" aria-hidden>
        <rect x="1" y="1" width="30" height="30" rx="8" fill="none" stroke="currentColor" strokeWidth="2" />
        <path d="M9 9h6a7 7 0 0 1 0 14H9z" fill="var(--accent)" />
      </svg>
      <span>Deeply</span>
    </Link>
  );
}

export function Themed({ brand, children }: { brand: Brand; children: React.ReactNode }) {
  useBrandFonts(brand);
  const style = useMemo(() => readThemedStyle(brand), [brand]);
  const scheme = useColorScheme();
  useEffect(() => {
    const background = readSchemeBrand(brand, scheme).colors.bg;
    document.body.style.background = background;
    document.documentElement.style.colorScheme = isLight(background) ? 'light' : 'dark';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', background);
  }, [brand, scheme]);
  return (
    <div className="themed" style={style}>
      {children}
    </div>
  );
}

export function SideFoot() {
  return (
    <div className="side-foot">
      <AccountButton />
      <span className="side-legal">
        Open source. Course content about third-party projects is unofficial.{' '}
        <a href="https://github.com/Benonii/deeply" target="_blank" rel="noreferrer">
          GitHub
        </a>
      </span>
    </div>
  );
}

export function Shell({ brand, nav, children }: { brand: Brand; nav: React.ReactNode; children: React.ReactNode }) {
  const route = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [route]);
  return (
    <Themed brand={brand}>
      <div className="shell">
        <button
          className="nav-toggle"
          onClick={() => setOpen(!open)}
          aria-label="Toggle navigation"
          aria-expanded={open}
        >
          <Menu size={18} aria-hidden />
        </button>
        <aside className={`sidebar ${open ? 'open' : ''}`}>
          <Wordmark />
          {nav}
          <SideFoot />
        </aside>
        <main className="main">{children}</main>
      </div>
      <CodeDrawer />
      <Toaster />
    </Themed>
  );
}

function NavItem({
  href,
  label,
  icon: NavIcon,
  isOn
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  isOn: boolean;
}) {
  return (
    <Link href={href} className={`nav-item ${isOn ? 'on' : ''}`}>
      <span className="nav-n">
        <NavIcon size={16} aria-hidden />
      </span>
      <span className="nav-t">{label}</span>
    </Link>
  );
}

function PublishedCourseLinks() {
  const ownedCourses = useQuery(anyApi.courses.myCourses, {}) as OwnedCourseSummary[] | undefined;
  const publishedCourses = ownedCourses?.filter((ownedCourse) => ownedCourse.status === 'ready') ?? [];
  if (publishedCourses.length === 0) return null;
  return (
    <>
      <div className="nav-label">Your courses</div>
      {publishedCourses.map((publishedCourse) => (
        <NavItem
          key={publishedCourse.slug}
          href={`/g/${publishedCourse.slug}`}
          label={publishedCourse.title}
          icon={BookOpen}
          isOn={false}
        />
      ))}
    </>
  );
}

function PlatformNav() {
  const route = usePathname();
  const client = useConvexClient();
  const navItem = (href: string, label: string, icon: LucideIcon, on: boolean) => (
    <NavItem key={href} href={href} label={label} icon={icon} isOn={on} />
  );
  return (
    <nav aria-label="Deeply">
      <div className="nav-label">Explore</div>
      {navItem('/', 'Chat', MessageSquare, route === '/')}
      {navItem('/create', 'Create a course', Plus, route.startsWith('/create'))}
      {navItem('/account', 'Account & credits', CircleUser, route.startsWith('/account'))}
      {client && <PublishedCourseLinks />}
    </nav>
  );
}

export function PlatformScreen({ children }: { children: React.ReactNode }) {
  return (
    <Shell brand={DEEPLY_BRAND} nav={<PlatformNav />}>
      {children}
    </Shell>
  );
}
