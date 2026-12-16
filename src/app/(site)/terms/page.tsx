import type { Metadata } from "next";
import { legal } from "@/config/legal";

export const metadata: Metadata = { title: "Terms | BrandBuilt", description: "The terms for the 2027 Scaling Guide and our messages." };

export default function Terms() {
  const mail = <a href={`mailto:${legal.email}`}>{legal.email}</a>;
  return (
    <main className="legal">
      <h1>Terms</h1>
      <p className="quiet">Last updated {legal.updated}</p>
      <p>These terms cover the 2027 Scaling Guide quiz, the guide, and the emails and texts that come with it. They are run by {legal.company}, which does business as BrandBuilt (&quot;we&quot;, &quot;us&quot;). By using them, you agree to these terms and to our <a href="/privacy">Privacy Policy</a>.</p>

      <h2>Who can use it</h2>
      <p>You need to be at least 18. Please give us your own, correct contact details.</p>

      <h2>What the guide is</h2>
      <p>The guide is free. It is written by AI from your quiz answers and from Zach&apos;s teaching. AI can make mistakes, so check anything important before you act on it.</p>

      <h2>Education, not advice</h2>
      <p>The guide and everything we send you is education. It is not business, financial, legal or tax advice. What you do with your store, your ads and your money is your decision.</p>

      <h2>No promised results</h2>
      <p>We don&apos;t promise any income, sales or results. Any numbers Zach shares are from his own experience and are not typical. Running a store and buying ads can lose you money.</p>

      <h2>Text messages</h2>
      <p>If you check the box on the quiz, you agree to get text messages from Zach and the BrandBuilt team ({legal.company}) at the number you entered. They may include your guide, tips and offers. Message frequency varies. Message and data rates may apply. Reply STOP to opt out at any time, or HELP for help. You can also email {mail}. You don&apos;t have to agree to texts to get your guide or to buy anything. Mobile carriers are not responsible for delayed or undelivered messages.</p>

      <h2>Using our content</h2>
      <p>Your guide is for your own use in your own business. Please don&apos;t resell it, republish it or pass it off as yours. Our names, content and teaching belong to us or to the people who license them to us.</p>

      <h2>Fair use of the site</h2>
      <p>Don&apos;t misuse the quiz, such as by sending false details, automated submissions or harmful content, or by trying to break into it. We can refuse or stop service to anyone who does.</p>

      <h2>Our programs</h2>
      <p>Getting the guide doesn&apos;t mean you&apos;ve been accepted into BrandBuilt or any other program. Paid programs have their own agreement.</p>

      <h2>Other companies</h2>
      <p>We mention and link to other companies, such as Meta. We don&apos;t control them, and they don&apos;t sponsor or endorse us.</p>

      <h2>Liability</h2>
      <p>The quiz and guide are provided as they are, without warranties of any kind. As far as the law allows, we are not liable for lost profits, lost ad spend or any indirect loss from using them. Nothing here limits rights that the law doesn&apos;t let us limit.</p>

      <h2>Changes</h2>
      <p>We may update these terms or stop offering the guide. The current version is always on this page, with the date at the top.</p>

      <h2>Contact</h2>
      <p>{legal.company}<br />{mail}</p>
    </main>
  );
}
