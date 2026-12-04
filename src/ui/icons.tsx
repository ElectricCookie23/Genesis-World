// The drawn marks on the rail: one line weight, on a 24-unit square, in the colour of the text beside them.
const PATHS = {
  experiments: 'M9 3h6M10 3v6l-5 10a1.4 1.4 0 0 0 1.3 2h11.4a1.4 1.4 0 0 0 1.3-2L14 9V3M7.6 15h8.8',
  mission: 'M5 21V4h13l-3 4.5 3 4.5H5',
  ages: 'M6.5 3h11M6.5 21h11M8 3c0 5 8 6 8 9s-8 4-8 9M16 3c0 5-8 6-8 9s8 4 8 9',
  goto: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M15.8 8.2l-2.3 5.3-5.3 2.3 2.3-5.3z',
  ground: 'M2.5 19 9 7.5l4 7 2.2-3.2 6.3 7.7z',
  chronicle: 'M5 5h14M5 10h14M5 15h9M5 20h6',
  notebook: 'M6 3h11a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6zM6 3v18M9.5 8h5M9.5 11.5h5M4 6.5h3M4 11.5h3M4 16.5h3',
  graphs: 'M4 4v16h16M7.5 15.5l4-5 3 3 5-7',
  tree: 'M12 21V4M12 15c0-5-6-4-6-10M12 12c0-4 6-3 6-8',
  peoples: 'M3 20v-8l4.5-4 4.5 4v8M12 20V8l4.5-4L21 8v12M2 20h20',
  watch: 'M2.5 12s3.5-6.5 9.5-6.5 9.5 6.5 9.5 6.5-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 0 0 0-5.6',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
};
export type IconName = keyof typeof PATHS;
export function Icon({ name }: { name: IconName }) {
  return <svg class={name} viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" stroke-width={name === 'more' ? 2.6 : 1.6} stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={PATHS[name]} /></svg>;
}
