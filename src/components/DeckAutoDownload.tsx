'use client'
import { useEffect } from 'react'
import { usePathname, useRouter } from 'next/navigation'

/** Back from sign-in with ?download=1: start the download once, then drop the flag from the URL. */
export default function DeckAutoDownload({ href }: { href: string }) {
  const router = useRouter()
  const path = usePathname()
  useEffect(() => {
    const a = document.createElement('a')
    a.href = href
    a.rel = 'noopener'
    document.body.appendChild(a)
    a.click()
    a.remove()
    router.replace(path, { scroll: false })
  }, [href, path, router])
  return null
}
