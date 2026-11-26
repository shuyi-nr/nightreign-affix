import type { Page } from '../lib/url';

const paths: Record<Page | 'spark', string[]> = {
  check: ['M12 2 21 12 12 22 3 12Z', 'm8 12 3 3 5-6'],
  catalog: ['M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'],
  heroes: ['M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0', 'M4 21v-2a8 8 0 0 1 16 0v2'],
  bosses: ['m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6Z', 'm9 10 6 6m0-6-6 6'],
  nightlord: ['M20 14a8.5 8.5 0 0 1-10-10A8.5 8.5 0 1 0 20 14Z', 'M18 3v4m-2-2h4'],
  world: ['m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2ZM9 3v16M15 5v16'],
  hollow: ['m3 8 9-5 9 5-9 5ZM3 13l9 5 9-5M3 18l9 5 9-5'],
  rules: ['M12 5C9 3 5 3 2 4v16c3-1 7-1 10 1 3-2 7-2 10-1V4c-3-1-7-1-10 1Zm0 0v16'],
  spark: ['m12 2 2.5 7.5L22 12l-7.5 2.5L12 22l-2.5-7.5L2 12l7.5-2.5Z'],
};
export function SiteIcon({ name, className = '' }: { name: keyof typeof paths; className?: string }) {
  return <svg className={`site-icon ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name].map((d, i) => <path d={d} key={i}/>)}</svg>;
}
