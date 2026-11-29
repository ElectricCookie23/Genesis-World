// Counts written out for the panels, so that one of a thing is one: "1 year", never "1 years".

/** "1 year", "12 years", "1,200 years". */
export function years(n: number): string {
  return `${n.toLocaleString('en-US')} ${n === 1 ? 'year' : 'years'}`;
}

/** "this year", "1 year ago", "1,200 years ago". */
export function yearsAgo(n: number): string {
  return n <= 0 ? 'this year' : `${years(n)} ago`;
}
