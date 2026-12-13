const paths = {
  crest: ['M13 1C7 3 6 13 15 15 8 17 3 9 13 1Z', 'M7 5C2 11 9 17 14 17L12 23 10 17M18 6C23 13 17 17 14 17', 'M15 4 16 8 19 9 16 10 15 14 14 10 11 9 14 8Z'],
  CURRENT_NORMAL: ['M12 2 19 10 12 22 5 10Z', 'M12 2V22M5 10 12 7 19 10M5 10 12 14 19 10M2 8 3 13 7 17M22 8 21 13 17 17'],
  LEGACY_NORMAL: ['M12 2 20 12 12 22 4 12Z', 'M8 7 12 12 16 7M8 17 12 12 16 17M2 12H7M17 12H22'],
  DEEP_POSITIVE: ['M14 2A10 10 0 1 0 22 15 9 9 0 0 1 14 2Z', 'M18 3 19 7 22 8 19 9 18 13 17 9 14 8 17 7Z'],
  COMPATIBILITY_ONLY: ['M11 5 4 5 4 12 12 20 20 12 20 5 13 5 8 10 12 14 16 10 11 5Z','M12 20v3M2 10h4M18 10h4'],
  bookmark: ['M6 3H18V21L12 17 6 21Z','M12 6V13M9 9.5H15'],
  link: ['M9 15 15 9','M10 7 13 4A5 5 0 0 1 20 11L17 14M14 17 11 20A5 5 0 0 1 4 13L7 10'],
  reset: ['M4 10A8 8 0 1 1 6 18M4 4V10H10'],
  copy: ['M8 8H20V21H8Z', 'M15 5V3H4V16H5'],
  archive: ['M4 6H20V21H4Z M2 3H22V6H2Z M9 10H15'],
  pen: ['M3 21 13 11','M6 18Q5 8 21 3L18 11 14 12 16 14Q12 18 6 18Z'],
  download: ['M12 3V16M7 11 12 16 17 11M4 16V21H20V16'],
  upload: ['M12 16V3M7 8 12 3 17 8M4 16V21H20V16'],
  check: ['M12 2 21 12 12 22 3 12Z', 'm8 12 3 3 5-6'],
  catalog: ['M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'],
  heroes: ['M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0', 'M4 21v-2a8 8 0 0 1 16 0v2'],
  bosses: ['m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Z', 'm9 10 6 6m0-6-6 6'],
  nightlord: ['M20 14a8.5 8.5 0 0 1-10-10A8.5 8.5 0 1 0 20 14Z', 'M18 3v4m-2-2h4'],
  world: ['m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2ZM9 3v16M15 5v16'],
  hollow: ['m3 8 9-5 9 5-9 5ZM3 13l9 5 9-5M3 18l9 5 9-5'],
  rules: ['M12 5C9 3 5 3 2 4v16c3-1 7-1 10 1 3-2 7-2 10-1V4c-3-1-7-1-10 1Zm0 0v16'],
};
export function SiteIcon({ name, className = '' }: { name: keyof typeof paths; className?: string }) {
  return <svg className={`site-icon ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name].map((d, i) => <path d={d} key={i}/>)}</svg>;
}
