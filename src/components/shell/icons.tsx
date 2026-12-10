type IconProps = { className?: string };

const base = {
  width: 18, height: 18, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
  strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true,
};

export function GitHubIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21" />
    </svg>
  );
}

export function LinkedInIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <rect x="3" y="3" width="18" height="18" rx="2.5" />
      <path d="M8 10v7M8 7v.01M12 17v-4a2 2 0 0 1 4 0v4M12 10v7" />
    </svg>
  );
}

export function MailIcon({ className }: IconProps) {
  return (
    <svg {...base} className={className}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m3.5 6.5 8.5 6.5 8.5-6.5" />
    </svg>
  );
}

export function DownloadIcon({ className }: IconProps) {
  return (
    <svg {...base} width={15} height={15} className={className}>
      <path d="M12 4v11m0 0-4.5-4.5M12 15l4.5-4.5M5 20h14" />
    </svg>
  );
}

export function contactIcon(href: string): "github" | "linkedin" | "email" | null {
  if (href.startsWith("mailto:")) return "email";
  if (/linkedin\.com/i.test(href)) return "linkedin";
  if (/github\.com/i.test(href)) return "github";
  return null;
}

const ICONS = { github: GitHubIcon, linkedin: LinkedInIcon, email: MailIcon };
const NAMES = { github: "GitHub", linkedin: "LinkedIn", email: "Email" };

/** GitHub, LinkedIn and Email from the Resume file's links, as named icon links. */
export function ContactIcons({ links, className }: { links: { label: string; href: string }[]; className?: string }) {
  return (
    <div className={className}>
      {links.map((l) => {
        const kind = contactIcon(l.href);
        if (!kind) return null;
        const Icon = ICONS[kind];
        return (
          <a key={l.href} href={l.href} aria-label={NAMES[kind]} title={NAMES[kind]}
            {...(l.href.startsWith("http") ? { target: "_blank", rel: "noreferrer" } : {})}>
            <Icon />
          </a>
        );
      })}
    </div>
  );
}
