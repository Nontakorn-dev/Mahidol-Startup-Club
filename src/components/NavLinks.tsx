'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'

export const NAV = [
  { href: '/opportunities', label: 'งานแข่ง & ทุน' },
  { href: '/teams', label: 'หาทีม & Co-Founder' },
  { href: '/people', label: 'เครือข่าย' },
]

export const DECKS_NAV = { href: '/decks', label: 'Pitch Deck' }

export default function NavLinks({ showDecks = false }: { showDecks?: boolean }) {
  const path = usePathname()
  const items = showDecks ? [...NAV, DECKS_NAV] : NAV
  return (
    <nav aria-label="Main" className="main-nav">
      {items.map((n) => {
        const active = path === n.href || path.startsWith(`${n.href}/`)
        return (
          <Link key={n.href} href={n.href} className={`nav-link ${active ? 'active' : ''}`} aria-current={active ? 'page' : undefined}>
            {n.label}
          </Link>
        )
      })}
    </nav>
  )
}
