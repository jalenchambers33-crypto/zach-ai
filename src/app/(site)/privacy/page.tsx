import type { Metadata } from "next";
import { legal } from "@/config/legal";

export const metadata: Metadata = { title: "Privacy Policy | BrandBuilt", description: "What we collect when you get your 2027 Scaling Guide, and what we do with it." };

// Keep this true: if the app starts collecting something new or sends data somewhere new, change this page too.
export default function Privacy() {
  const mail = <a href={`mailto:${legal.email}`}>{legal.email}</a>;
  return (
    <main className="legal">
      <h1>Privacy Policy</h1>
      <p className="quiet">Last updated {legal.updated}</p>
      <p>This policy covers the 2027 Scaling Guide quiz, the guide itself, and the emails and texts that come with it. They are run by {legal.company}, which does business as BrandBuilt (&quot;we&quot;, &quot;us&quot;).</p>

      <h2>What we collect</h2>
      <ul>
        <li>Your first name, email address and mobile number.</li>
        <li>Your quiz answers, including anything you type in your own words.</li>
        <li>Whether you agreed to get text messages, when you agreed, and the wording you saw.</li>
        <li>The guide we write for you, and whether our emails to you were sent, opened or clicked.</li>
        <li>Basic technical information, such as your IP address, which our servers use to run the site and stop abuse.</li>
      </ul>

      <h2>How we use it</h2>
      <ul>
        <li>To write your guide and send it to you.</li>
        <li>To follow up by email about the guide, our content and our programs.</li>
        <li>To text you, if you checked the box agreeing to it.</li>
        <li>To understand what people need help with and improve what we offer.</li>
        <li>To keep the site secure and meet our legal obligations.</li>
      </ul>

      <h2>Your guide is written by AI</h2>
      <p>Your first name and quiz answers are sent to Anthropic, the company that makes the AI model we use, so it can write your guide. We don&apos;t send it your email address or mobile number. Please don&apos;t type private details, such as passwords or account numbers, into the quiz.</p>

      <h2>Who we share it with</h2>
      <p>We share your information with companies that run parts of this for us: website hosting and database providers, our email provider, our customer management system, and Anthropic as described above. We may also share it if the law requires it, or if the business is sold or merged. We don&apos;t sell your personal information.</p>

      <h2>Text messages</h2>
      <p>We only text you if you checked the box agreeing to it. You don&apos;t have to agree to get your guide. Message frequency varies, and message and data rates may apply. Reply STOP at any time to opt out, or HELP for help.</p>
      <p><strong>We don&apos;t share or sell your mobile number, or your agreement to get texts, to third parties or affiliates for their marketing.</strong> Only the companies that help us send the messages get it.</p>

      <h2>Cookies and other sites</h2>
      <p>The confirmation page saves a small amount of information in your browser so it can show your guide&apos;s progress. Our other pages, such as the application page, may use cookies and tools from companies like Google to measure visits, play videos and show ads. You can block or delete cookies in your browser settings. Sites we link to have their own policies.</p>

      <h2>How long we keep it</h2>
      <p>We keep your information for as long as we need it for the reasons above, or as long as the law requires. You can ask us to delete it sooner.</p>

      <h2>Your choices</h2>
      <p>Every marketing email has an unsubscribe link. You can also email {mail} to ask for a copy of your information, or to have it corrected or deleted. Depending on where you live, you may have other rights under your local law, and we&apos;ll honor them.</p>

      <h2>Security</h2>
      <p>We take reasonable steps to protect your information, including encrypted connections and limited access. No website can promise perfect security.</p>

      <h2>Age</h2>
      <p>The quiz and guide are for people 18 and older. We don&apos;t knowingly collect information from children. If you think a child has sent us their information, email us and we&apos;ll delete it.</p>

      <h2>Changes</h2>
      <p>If we change this policy, we&apos;ll post the new version here and update the date at the top.</p>

      <h2>Contact</h2>
      <p>{legal.company}<br />{mail}</p>
      <p><a href="/terms">Terms</a></p>
    </main>
  );
}
