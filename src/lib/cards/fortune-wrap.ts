const thai = new Intl.Segmenter('th', { granularity: 'word' })

/** Fill each row using the target font's shaped width. Spaces are part of the
 * next word, except for the repetition mark, which belongs to the previous one. */
export function wrapFortune(copy: string, maxWidth: number, measure: (line: string) => number): string[] {
  const words: string[] = []
  let gap = ''
  for (const { segment } of thai.segment(copy)) {
    if (!segment.trim()) {
      gap += segment
      continue
    }
    const last = words.at(-1)?.trim()
    // ICU can break these words inside a syllable or a compound.
    if (last && (segment === 'ๆ' || (!gap && ['ไอเดีย', 'ยุ่งเหยิน'].includes(last + segment)))) {
      words[words.length - 1] += gap + segment
    } else {
      words.push(gap + segment)
    }
    gap = ''
  }
  const rows: string[] = []
  let line = ''
  for (const word of words) {
    if (line && measure(line + word) > maxWidth) {
      rows.push(line)
      line = ''
    }
    line += line ? word : word.trimStart()
  }
  if (line) rows.push(line)
  return rows
}
