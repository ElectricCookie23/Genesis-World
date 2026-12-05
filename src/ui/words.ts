// Counts written out for the panels, so that one of a thing is one: "1 year", never "1 years".

/** "1 year", "12 years", "1,200 years". */
export function years(n: number): string {
  // (a count of years is whole: a span worked out from two dates is not, and was printed with its fraction)
  const k = Math.round(n);
  return `${k.toLocaleString('en-US')} ${k === 1 ? 'year' : 'years'}`;
}

/** "this year", "1 year ago", "1,200 years ago". */
export function yearsAgo(n: number): string {
  return n <= 0 ? 'this year' : `${years(n)} ago`;
}
