import type { PublicAuthor } from '@/lib/types'

/** Co-founder posts kept first on the home page and /teams (StepDee, นนทกร). A closed post drops out by itself. */
export const PINNED_COFOUNDERS = ['3f537064-1906-4bd6-93f2-025dd6020867']
const pinned = (p: { author: PublicAuthor; key?: string }) => (!p.author.anonymous && PINNED_COFOUNDERS.some((id) => p.key === `c-${id}`) ? 1 : 0)

/**
 * Order for team / seeker / co-founder feeds: posts people can trust come first —
 * named + Mahidol-verified, then named, then anonymous — newest first within each group.
 * An anonymous post stays below named ones even if it's newer. The club's pinned posts lead.
 */
export function trustRank(author: PublicAuthor): number {
  if (author.anonymous) return 0
  return author.verified ? 2 : 1
}

export function byTrust<T extends { author: PublicAuthor; at: string; key?: string }>(a: T, b: T): number {
  return pinned(b) - pinned(a) || trustRank(b.author) - trustRank(a.author) || b.at.localeCompare(a.at)
}
