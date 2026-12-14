import { brand } from "@/config/brand";

/** The site's own pages carry the Zach / BrandBuilt band. The embed (src/app/embed) does not. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <header className="band"><div><b>{brand.person}</b><span>{brand.company}</span></div></header>
      {children}
    </>
  );
}
