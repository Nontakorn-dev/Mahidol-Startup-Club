import { Kanit } from 'next/font/google'
import './fortune.css'

// The heavy cut of the headline font, as on the cards and in the clip. Loaded on these pages only.
const black = Kanit({ subsets: ['thai', 'latin'], weight: '900', variable: '--font-black', display: 'swap' })

export default function FortuneLayout({ children }: { children: React.ReactNode }) {
  return <div className={`${black.variable} ft-page`}>{children}</div>
}
