export function Picture({ name, className = '' }: { name: string; className?: string }) {
  return (
    <img
      className={'picture ' + className}
      src={'/pictures/' + name + '.svg'}
      alt=""
      draggable={false}
    />
  );
}
const paths: Record<string, string> = {
  arrow: 'M5 12h14m-6-6 6 6-6 6',
  back: 'M19 12H5m6-6-6 6 6 6',
  sound: 'M4 9h4l5-4v14l-5-4H4z M17 8q6 4 0 8',
  mute: 'M4 9h4l5-4v14l-5-4H4z M17 9l5 6m0-6-5 6',
  check: 'm5 12 4 4L19 6',
  plus: 'M12 5v14M5 12h14',
  home: 'm3 11 9-8 9 8M6 10v11h12V10M10 21v-7h4v7',
  book: 'M3 5q5-2 9 1 4-3 9-1v15q-5-2-9 0-4-2-9 0zM12 6v14',
  people:
    'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2m20 0v-2a4 4 0 0 0-3-4M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8m8-8a4 4 0 0 1 0 8',
  chart: 'M4 3v18h17M8 17v-4m5 4V8m5 9V5',
  wifi: 'M3 8q9-8 18 0M6 12q6-5 12 0m-9 4q3-2 6 0m-3 4h.01',
  refresh: 'M20 7v5h-5M4 17v-5h5M6 7a7 7 0 0 1 12-2l2 3M4 16l2 3a7 7 0 0 0 12-2',
  chevronDown: 'm6 9 6 6 6-6',
  pencil: 'M4 16 17 3l4 4L8 20l-5 1zM14 6l4 4',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
  logout: 'M9 4H4v16h5m4-4 5-4-5-4m-5 4h13',
  help: 'M9 8a3 3 0 1 1 5 2c-2 1-2 2-2 4m0 4h.01',
  star: 'm12 3 3 6 6 1-4 5 1 6-6-3-6 3 1-6-4-5 6-1z',
  download: 'M12 3v12m-5-5 5 5 5-5M4 17v4h16v-4',
  leaf: 'M20 4Q4 2 4 13a7 7 0 0 0 13 3q3-5 3-12ZM5 20 15 10',
};
export function Icon({ name, size = 20 }: { name: string; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={paths[name] || paths.leaf} />
    </svg>
  );
}
