'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

export const NAV = [
  { href: '/opportunities', label: 'งานแข่ง & ทุน' },
  { href: '/teams', label: 'หาทีม & Co-Founder' },
  { href: '/people', label: 'เครือข่าย' },
]

export type NavItem = { href: string; label: string; accent?: boolean }
/** Links of released features, added by the (server) Header — never present for people who can't see them. */
export const DECKS_NAV: NavItem = { href: '/decks', label: 'Pitch Deck' }
export const CAMPAIGN_NAV: NavItem = { href: '/start-something', label: 'START 2027', accent: true }

export default function NavLinks({ extra = [] }: { extra?: NavItem[] }) {
  const path = usePathname()
  const items: NavItem[] = [...NAV, ...extra]
  return (
    <nav aria-label="Main" className="main-nav">
      {items.map((n) => {
        const active = path === n.href || path.startsWith(`${n.href}/`)
        return (
          <Link key={n.href} href={n.href} className={`nav-link ${active ? 'active' : ''} ${'accent' in n && n.accent ? 'nav-accent' : ''}`} aria-current={active ? 'page' : undefined}>
            {n.label}
          </Link>
        )
      })}
    </nav>
  )
}
