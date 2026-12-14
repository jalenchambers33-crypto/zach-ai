import { env } from "@/config/env";

/** The consent wording with its two link placeholders turned into links once the URLs are supplied. */
export default function Consent() {
  const links: Record<string, [string, string]> = {
    "[PRIVACY POLICY LINK]": ["Privacy Policy", env.privacyPolicyLink], "[TERMS LINK]": ["Terms", env.termsLink],
  };
  return env.smsConsentText.split(/(\[PRIVACY POLICY LINK\]|\[TERMS LINK\])/).map((part, i) => {
    const [label, href] = links[part] ?? [];
    return href ? <a key={i} href={href} target="_blank" rel="noopener">{label}</a> : part;
  });
}
