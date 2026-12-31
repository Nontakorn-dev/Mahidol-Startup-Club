'use client'
import Link from 'next/link'
import type { ComponentProps } from 'react'

/**
 * A Link that also counts one anonymous campaign click (`cta.<name>`, see CLIENT_METRIC in
 * src/lib/metrics.ts). sendBeacon survives the navigation; counting is best-effort and never blocks.
 */
export default function TrackedLink({ metric, onClick, ...props }: ComponentProps<typeof Link> & { metric: string }) {
  return (
    <Link
      {...props}
      onClick={(e) => {
        onClick?.(e)
        try {
          navigator.sendBeacon?.('/api/metrics', new Blob([JSON.stringify({ m: `cta.${metric}` })], { type: 'application/json' }))
        } catch {
          /* best-effort */
        }
      }}
    />
  )
}
