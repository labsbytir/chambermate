import type { CueName } from "../core/types.ts";

const SVG_OPEN =
  'xmlns="http://www.w3.org/2000/svg" viewBox="0 0 72 54" width="72" height="54" aria-hidden="true"';

export function cueSvg(name: CueName): string {
  switch (name) {
    case "thinking":
      return `<svg ${SVG_OPEN}>
        <circle cx="14" cy="42" r="4" fill="#fff" stroke="#a8a29e" stroke-width="2"/>
        <circle cx="24" cy="33" r="6" fill="#fff" stroke="#a8a29e" stroke-width="2"/>
        <g stroke="#d97706" stroke-width="3" stroke-linecap="round">
          <line x1="50" y1="4" x2="50" y2="10"/><line x1="38" y1="10" x2="42" y2="15"/>
          <line x1="62" y1="10" x2="58" y2="15"/>
        </g>
        <circle cx="50" cy="26" r="11" fill="#fde68a" stroke="#d97706" stroke-width="2"/>
        <rect x="45" y="36" width="10" height="5" rx="1" fill="#92400e"/>
      </svg>`;
    case "joke":
      return `<svg ${SVG_OPEN}>
        <path d="M18 6 C18 6 10 18 10 25 a8 8 0 0 0 16 0 C26 18 18 6 18 6 Z" fill="#7dd3fc" stroke="#0284c7" stroke-width="2"/>
        <path d="M54 6 C54 6 46 18 46 25 a8 8 0 0 0 16 0 C62 18 54 6 54 6 Z" fill="#7dd3fc" stroke="#0284c7" stroke-width="2"/>
        <path d="M24 34 a12 12 0 0 0 24 0" fill="none" stroke="#b45309" stroke-width="3" stroke-linecap="round"/>
      </svg>`;
    case "sleepy":
      return `<svg ${SVG_OPEN}>
        <text x="30" y="18" font-size="14" fill="#6366f1" font-weight="700">z</text>
        <text x="42" y="30" font-size="19" fill="#6366f1" font-weight="700">z</text>
        <text x="54" y="44" font-size="25" fill="#6366f1" font-weight="700">z</text>
        <path d="M8 40 a10 7 0 0 0 20 0" fill="none" stroke="#6366f1" stroke-width="2.5" stroke-linecap="round"/>
      </svg>`;
    case "reminder":
      return `<svg ${SVG_OPEN}>
        <path d="M36 8 a16 16 0 0 1 16 16 c0 8 3 11 5 13 H15 c2-2 5-5 5-13 a16 16 0 0 1 16-16 Z" fill="#fbbf24" stroke="#b45309" stroke-width="2"/>
        <circle cx="36" cy="43" r="4" fill="#b45309"/>
        <path d="M60 10 a8 8 0 0 1 4 12" fill="none" stroke="#b45309" stroke-width="2.5" stroke-linecap="round"/>
        <path d="M12 10 a8 8 0 0 0-4 12" fill="none" stroke="#b45309" stroke-width="2.5" stroke-linecap="round"/>
      </svg>`;
    case "celebrate":
      return `<svg ${SVG_OPEN}>
        <rect x="10" y="14" width="9" height="5" rx="1" fill="#ef4444" transform="rotate(-24 14 16)"/>
        <rect x="28" y="6" width="9" height="5" rx="1" fill="#3b82f6" transform="rotate(18 32 8)"/>
        <rect x="46" y="16" width="9" height="5" rx="1" fill="#22c55e" transform="rotate(40 50 18)"/>
        <rect x="18" y="30" width="9" height="5" rx="1" fill="#eab308" transform="rotate(12 22 32)"/>
        <rect x="50" y="34" width="9" height="5" rx="1" fill="#a855f7" transform="rotate(-32 54 36)"/>
        <circle cx="36" cy="24" r="4" fill="#f97316"/>
        <circle cx="12" cy="42" r="3" fill="#06b6d4"/>
        <circle cx="60" cy="44" r="3" fill="#ec4899"/>
      </svg>`;
    case "breathing":
      return `<svg ${SVG_OPEN}>
        <circle cx="36" cy="27" r="7" fill="none" stroke="#0d9488" stroke-width="2.5"/>
        <circle cx="36" cy="27" r="14" fill="none" stroke="#2dd4bf" stroke-width="2.5"/>
        <circle cx="36" cy="27" r="21" fill="none" stroke="#99f6e4" stroke-width="2.5"/>
      </svg>`;
    case "water":
      return `<svg ${SVG_OPEN}>
        <path d="M24 14 h24 l-3 32 a5 5 0 0 1-5 4 H32 a5 5 0 0 1-5-4 Z" fill="#e0f2fe" stroke="#0284c7" stroke-width="2"/>
        <line x1="42" y1="14" x2="48" y2="4" stroke="#ec4899" stroke-width="3" stroke-linecap="round"/>
        <path d="M36 24 C36 24 31 31 31 35 a5 5 0 0 0 10 0 C41 31 36 24 36 24 Z" fill="#38bdf8"/>
      </svg>`;
    case "food":
      return `<svg ${SVG_OPEN}>
        <circle cx="36" cy="32" r="15" fill="#ef4444" stroke="#991b1b" stroke-width="2"/>
        <path d="M36 18 C36 12 40 8 44 7" fill="none" stroke="#92400e" stroke-width="3" stroke-linecap="round"/>
        <ellipse cx="47" cy="11" rx="7" ry="4" fill="#22c55e" transform="rotate(-24 47 11)"/>
      </svg>`;
    case "stretch":
      return `<svg ${SVG_OPEN}>
        <circle cx="26" cy="22" r="7" fill="#fbbf24" stroke="#b45309" stroke-width="2"/>
        <path d="M26 30 L20 44" stroke="#b45309" stroke-width="3" stroke-linecap="round"/>
        <path d="M26 34 L44 20" stroke="#b45309" stroke-width="3" stroke-linecap="round"/>
        <path d="M38 14 L46 16 L44 24" fill="none" stroke="#b45309" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
      </svg>`;
    case "idle":
      return "";
  }
}

const ALLOWED_TAGS = new Set([
  "svg",
  "g",
  "defs",
  "path",
  "circle",
  "ellipse",
  "rect",
  "line",
  "polyline",
  "polygon",
  "text",
  "tspan",
  "title",
  "desc",
  "linearGradient",
  "radialGradient",
  "stop",
  "clipPath",
  "mask",
  "pattern",
  "use",
]);

export function sanitizeSvg(svg: string): string {
  if (
    typeof DOMParser === "undefined" ||
    typeof XMLSerializer === "undefined"
  ) {
    return "";
  }
  let doc: Document;
  try {
    doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  } catch {
    return "";
  }
  if (doc.querySelector("parsererror")) return "";
  const root = doc.documentElement;
  if (!root || root.tagName.toLowerCase() !== "svg") return "";

  const walk = (node: Element): void => {
    for (const child of [...node.children]) {
      const tag = child.tagName.toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) {
        child.remove();
        continue;
      }
      for (const attr of [...child.attributes]) {
        const name = attr.name.toLowerCase();
        const value = attr.value.trim();
        if (
          name.startsWith("on") ||
          name === "style" ||
          name === "src" ||
          ((name === "href" || name === "xlink:href") && !value.startsWith("#"))
        ) {
          child.removeAttribute(attr.name);
        }
      }
      walk(child);
    }
  };
  walk(root);
  for (const attr of [...root.attributes]) {
    const name = attr.name.toLowerCase();
    if (name.startsWith("on") || name === "style")
      root.removeAttribute(attr.name);
  }
  return new XMLSerializer().serializeToString(root);
}
