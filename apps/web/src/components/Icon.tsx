import type { SVGProps } from "react";

export type IconName =
  | "activity"
  | "arrow"
  | "book"
  | "calls"
  | "check"
  | "chevron"
  | "clock"
  | "close"
  | "download"
  | "evidence"
  | "insights"
  | "pause"
  | "people"
  | "play"
  | "reset"
  | "search"
  | "settings"
  | "spark"
  | "user"
  | "upload"
  | "weave";

const paths: Record<IconName, React.ReactNode> = {
  activity: <path d="M3 12h3l2-5 4 10 2-5h7" />,
  arrow: <><path d="M5 12h14" /><path d="m14 7 5 5-5 5" /></>,
  book: <><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v16H6.5A2.5 2.5 0 0 0 4 21.5z" /><path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H13v16h4.5a2.5 2.5 0 0 1 2.5 2.5z" /></>,
  calls: <path d="M7.2 3.8 10 7.2 8.4 9.6a14 14 0 0 0 6 6l2.4-1.6 3.4 2.8-.8 3.1c-.2.8-1 1.3-1.8 1.2C9.7 20.1 3.9 14.3 2.9 6.4c-.1-.8.4-1.6 1.2-1.8z" />,
  check: <path d="m5 12 4 4L19 6" />,
  chevron: <path d="m9 18 6-6-6-6" />,
  clock: <><circle cx="12" cy="12" r="9" /><path d="M12 7v5l3 2" /></>,
  close: <><path d="m6 6 12 12" /><path d="M18 6 6 18" /></>,
  download: <><path d="M12 3v12" /><path d="m7 10 5 5 5-5" /><path d="M5 21h14" /></>,
  evidence: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /><path d="M8 11h6M11 8v6" /></>,
  insights: <><path d="M4 20V10" /><path d="M10 20V4" /><path d="M16 20v-7" /><path d="M22 20H2" /></>,
  pause: <><path d="M9 6v12" /><path d="M15 6v12" /></>,
  people: <><circle cx="9" cy="8" r="3" /><path d="M3 20a6 6 0 0 1 12 0" /><path d="M16 5.5a3 3 0 0 1 0 5.5" /><path d="M17 14a5 5 0 0 1 4 5" /></>,
  play: <path d="m9 6 9 6-9 6z" />,
  reset: <><path d="M4 12a8 8 0 1 0 2.3-5.7L4 8.6" /><path d="M4 4v4.6h4.6" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></>,
  settings: <><path d="M4 7h16M4 12h16M4 17h16" /><circle cx="9" cy="7" r="1.75" fill="currentColor" /><circle cx="15" cy="12" r="1.75" fill="currentColor" /><circle cx="9" cy="17" r="1.75" fill="currentColor" /></>,
  spark: <><path d="m12 3 1.2 4.1L17 9l-3.8 1.9L12 15l-1.2-4.1L7 9l3.8-1.9z" /><path d="m19 15 .6 2.1 1.9.9-1.9.9L19 21l-.6-2.1-1.9-.9 1.9-.9z" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  upload: <><path d="M12 16V4" /><path d="m7 9 5-5 5 5" /><path d="M5 20h14" /></>,
  weave: <><circle cx="6" cy="6" r="2" /><circle cx="18" cy="6" r="2" /><circle cx="12" cy="18" r="2" /><path d="M7.7 7.1 11 16M16.3 7.1 13 16M8 6h8" /></>
};

export function Icon({ name, ...props }: { name: IconName } & SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...props}>
      {paths[name]}
    </svg>
  );
}
