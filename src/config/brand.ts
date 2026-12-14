// The one place to change the look. Accent red #E8102F matches the BrandBuilt lander.
// The page (CSS variables in layout.tsx) and the PDF both read from here.
export const brand = {
  person: "Zach",
  company: "BrandBuilt",
  font: "'Helvetica Neue', Helvetica, Arial, sans-serif",
  colors: {
    accent: "#E8102F",
    ink: "#000000",
    paper: "#FFFFFF",
    quiet: "#555555",
    line: "#D4D4D4",
  },
} as const;

export function hexToRgb01(hex: string): [number, number, number] {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as [number, number, number];
}
