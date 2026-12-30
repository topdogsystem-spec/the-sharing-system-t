import { createFileRoute } from "@tanstack/react-router";

import {
  LegalCallout,
  LegalList,
  LegalPageShell,
  LegalSection,
  type LegalTocItem,
} from "@/components/legal/LegalPageShell";

export const Route = createFileRoute("/terms")({
  head: () => ({
    meta: [
      { title: "Terms & Conditions — The Sharing System" },
      {
        name: "description",
        content:
          "The rules for using The Sharing System: member accounts, sharing and marketing compliance, text message (SMS) terms, Share Plus billing, and promotions.",
      },
      {
        property: "og:title",
        content: "Terms & Conditions — The Sharing System",
      },
      {
        property: "og:description",
        content:
          "Member accounts, sharing and marketing compliance, text message (SMS) terms, Share Plus billing, and promotion rules for The Sharing System.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: TermsPage,
});

const EFFECTIVE_DATE = "December 18, 2026";

const TOC: LegalTocItem[] = [
  { id: "acceptance", label: "Acceptance" },
  { id: "accounts", label: "Eligibility and accounts" },
  { id: "independent-status", label: "Independent status" },
  { id: "acceptable-use", label: "Acceptable use" },
  { id: "sharing-compliance", label: "Sharing and marketing compliance" },
  { id: "text-messaging", label: "Text messaging terms (SMS)" },
  { id: "your-content", label: "Your content" },
  { id: "subscription", label: "Share Plus subscription" },
  { id: "promotions", label: "Promotions and contests" },
  { id: "calculator", label: "Calculator and product information" },
  { id: "intellectual-property", label: "Intellectual property" },
  { id: "third-parties", label: "Third-party sites and products" },
  { id: "warranties", label: "Disclaimer of warranties" },
  { id: "liability", label: "Limitation of liability" },
  { id: "indemnification", label: "Indemnification" },
  { id: "termination", label: "Termination" },
  { id: "governing-law", label: "Governing law and disputes" },
  { id: "changes", label: "Changes to these terms" },
  { id: "contact", label: "Contact us" },
];

function TermsPage() {
  return (
    <LegalPageShell
      title="Terms & Conditions"
      summary="These terms are the agreement between you and The Sharing System (a Healthy Endeavors company). They cover your member account, how you may share content and contact prospects, our text message (SMS) program, Share Plus billing, and promotions."
      effectiveDate={EFFECTIVE_DATE}
      current="terms"
      toc={TOC}
    >
      <LegalSection id="acceptance" heading="1. Acceptance of these terms">
        <p>
          These Terms &amp; Conditions (&quot;Terms&quot;) are a legal agreement
          between you and The Sharing System (a Healthy Endeavors company)
          (&quot;we,&quot; &quot;us,&quot; or &quot;our&quot;), which operates
          thesharingsystem.biz and the related video library, sharing tools, dog
          food calculator, and member dashboard (the &quot;Service&quot;).
        </p>
        <p>
          By creating an account, signing in, or using the Service, you agree to
          these Terms and to our Privacy Policy. If you do not agree, do not use
          the Service. If you use the Service on behalf of a business, you
          represent that you are authorized to bind that business to these
          Terms.
        </p>
      </LegalSection>

      <LegalSection id="accounts" heading="2. Eligibility and accounts">
        <LegalList>
          <li>You must be at least 18 years old to create an account.</li>
          <li>
            Provide accurate, current information — including your name, email
            address, and mobile phone number — and keep it up to date.
          </li>
          <li>
            One account per person. Accounts are personal and may not be shared,
            sold, or transferred.
          </li>
          <li>
            You are responsible for your password and for all activity under
            your account. Tell us promptly if you believe your account has been
            accessed without your permission.
          </li>
          <li>
            We may suspend or close accounts that violate these Terms, as
            described in Section 16.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection id="independent-status" heading="3. Independent status">
        <p>
          The Service is an independent marketing, training, and calculation
          tool used by independent Life&apos;s Abundance representatives. It is
          not operated by, endorsed by, or sponsored by Life&apos;s Abundance,
          Inc.
        </p>
        <p>
          Your relationship with Life&apos;s Abundance — including your
          representative agreement, compensation, product claims, and compliance
          obligations — is solely between you and Life&apos;s Abundance. Nothing
          in these Terms or in the Service creates an employment, agency,
          partnership, or joint venture relationship with us, and nothing in the
          Service is a promise of income, rank, or earnings.
        </p>
      </LegalSection>

      <LegalSection id="acceptable-use" heading="4. Acceptable use">
        <p>You agree not to:</p>
        <LegalList>
          <li>
            Send unsolicited messages, or contact anyone who has asked you to
            stop, through any channel.
          </li>
          <li>
            Upload, import, or use purchased, rented, scraped, or harvested
            contact lists.
          </li>
          <li>
            Make unauthorized product, health, medical, or income claims, or
            alter approved videos, images, or copy in a way that changes their
            meaning.
          </li>
          <li>
            Misrepresent your relationship with Life&apos;s Abundance, with us,
            or with any other person.
          </li>
          <li>
            Use the calculator, comparison, or statistics in a misleading way,
            or present estimates as guaranteed prices or results.
          </li>
          <li>
            Upload content that is unlawful, infringing, defamatory, obscene, or
            that you do not have the right to share, or content featuring
            another person without their permission.
          </li>
          <li>
            Access another member&apos;s account, probe or bypass our security
            or access controls, scrape the Service, or interfere with its
            operation.
          </li>
          <li>
            Resell, sublicense, or provide the Service to third parties as your
            own product.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection
        id="sharing-compliance"
        heading="5. Sharing and marketing compliance"
      >
        <p>
          You are solely responsible for how you share content and how you
          contact prospects. When you share a video, link, plan, or release
          form, you represent that:
        </p>
        <LegalList>
          <li>
            You have any consent or other lawful basis required to call, text,
            or email the people you contact, and you honor every opt-out request
            promptly.
          </li>
          <li>
            You comply with all applicable laws and platform rules, including
            the Telephone Consumer Protection Act, the CAN-SPAM Act, the FTC
            Endorsement Guides, state marketing and privacy laws, and the rules
            of the social platforms you use.
          </li>
          <li>
            You comply with Life&apos;s Abundance policies, including its rules
            on approved claims, advertising, and the use of its trademarks.
          </li>
        </LegalList>
        <p>
          The Service records page views and clicks on the links you share so
          you can see your own statistics and participate in member promotions.
          Prospects who visit a shared page are not members and are not asked to
          create an account. The Service does not send messages to your
          prospects on your behalf; any message you send to a prospect is sent
          by you, from your own phone or email account, and is your
          responsibility.
        </p>
        <p>
          You agree to indemnify us for claims arising from your marketing
          activities, as described in Section 15.
        </p>
      </LegalSection>

      <LegalSection id="text-messaging" heading="6. Text messaging terms (SMS)">
        <LegalCallout title="SMS program terms">
          <p>
            By providing your mobile phone number and opting in, you agree to
            receive text messages from The Sharing System (a Healthy Endeavors
            company) at that number. Message frequency varies. Message and data
            rates may apply. Reply{" "}
            <strong className="text-foreground">STOP</strong> to cancel at any
            time, or reply <strong className="text-foreground">HELP</strong> for
            help. Consent is not a condition of membership or of any purchase.
          </p>
        </LegalCallout>
        <p>
          <strong className="font-semibold text-foreground">
            Program description.
          </strong>{" "}
          The Sharing System (a Healthy Endeavors company) SMS program sends
          account and security notices (verification, password resets, sign-in
          alerts), support replies, subscription and billing notices, reminders
          about plans or pets you saved, and — only if you separately opt in —
          promotional messages about features, training, and member promotions.
        </p>
        <p>
          <strong className="font-semibold text-foreground">
            Frequency and cost.
          </strong>{" "}
          Message frequency varies. Service messages are typically no more than
          four per month; promotional messages are typically no more than eight
          per month. Message and data rates may apply according to your mobile
          plan. We do not charge you for the messages themselves.
        </p>
        <p>
          <strong className="font-semibold text-foreground">
            Opting out and getting help.
          </strong>{" "}
          Reply STOP to any message to stop texts from that program. Reply HELP
          for help, or contact us through the Support portal. Opt-out requests
          are honored promptly and in any event within 24 hours. Opting out of
          texts does not affect email or in-app messages, and you can opt back
          in by updating your profile.
        </p>
        <p>
          <strong className="font-semibold text-foreground">
            Mobile information is not shared.
          </strong>{" "}
          We do not sell, rent, or share your mobile phone number, your SMS
          consent, or your opt-in data with any third party or affiliate for
          their own marketing or promotional purposes. Mobile information is
          shared only with the messaging and infrastructure providers that
          transmit messages on our behalf.
        </p>
        <p>
          <strong className="font-semibold text-foreground">Carriers.</strong>{" "}
          Mobile carriers are not liable for delayed or undelivered messages.
          Delivery is subject to effective transmission from your network
          operator and is not guaranteed. The program may not be available on
          every carrier or rate plan.
        </p>
        <p>
          <strong className="font-semibold text-foreground">Changes.</strong> We
          may change, suspend, or end the SMS program, or change the messages it
          sends, with notice where required. We will not send you messages that
          are inconsistent with the consent you gave.
        </p>
      </LegalSection>

      <LegalSection id="your-content" heading="7. Your content">
        <p>
          You keep ownership of the videos, testimonials, reviews, release
          forms, and other material you submit (&quot;Your Content&quot;). You
          grant us a worldwide, non-exclusive, royalty-free license to host,
          store, reproduce, format, display, and distribute Your Content as
          needed to operate, promote, and improve the Service — including
          showing it to other members, on shared pages, and in training
          material.
        </p>
        <p>
          You represent that you own or have all necessary rights and consents
          to Your Content, including written releases from every person who
          appears in or is identifiable in it. We may decline to publish, edit
          for length or formatting, or remove any content that violates these
          Terms or that we believe could expose us or another member to
          liability.
        </p>
        <p>
          Content you publish may be visible to other members and to visitors of
          shared pages. Do not submit anything you are not comfortable making
          public.
        </p>
      </LegalSection>

      <LegalSection
        id="subscription"
        heading="8. Share Plus subscription, billing, and cancellation"
      >
        <LegalList>
          <li>
            Some features require a paid Share Plus subscription. The price and
            billing period are shown at checkout before you pay.
          </li>
          <li>
            Subscriptions renew automatically at the end of each billing period
            until canceled. Payment is processed by our payment provider; we do
            not store your full card number.
          </li>
          <li>
            You can cancel at any time from your Subscription settings. Access
            continues through the end of the period you already paid for, and
            the subscription then ends without further charges.
          </li>
          <li>
            Except where required by law, payments are non-refundable and
            partial periods are not refunded or prorated.
          </li>
          <li>
            If a payment fails, we may retry it and may suspend premium features
            until it succeeds. We will not delete your saved data because of a
            failed payment without notice.
          </li>
          <li>
            We may change subscription prices with advance notice. A price
            change applies to your next billing period after the notice, and you
            may cancel before it takes effect.
          </li>
          <li>
            Promotional or complimentary access (for example, a free Share Plus
            period earned through a promotion) ends on the date stated when it
            was granted and is not a paid subscription.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection id="promotions" heading="9. Promotions and contests">
        <LegalList>
          <li>
            Promotions are open only to members who meet the eligibility stated
            in the announcement — for example, active Share Plus members during
            the promotion window.
          </li>
          <li>
            Scoring follows the published rules for each promotion. Where a
            promotion counts clicks or page views, each prospect counts once per
            segment, and only activity inside the stated window counts.
          </li>
          <li>
            Ties are broken by whichever member reached the score first, unless
            the announcement states otherwise.
          </li>
          <li>
            Winners are responsible for any taxes on a prize. Prizes are awarded
            as described in the announcement and have no cash equivalent unless
            stated.
          </li>
          <li>
            We may verify activity, disqualify entries produced by automated,
            incentivized, or fraudulent traffic, and modify, suspend, or cancel
            a promotion with notice where required. Our decisions on scoring and
            eligibility are final.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection
        id="calculator"
        heading="10. Calculator and product information"
      >
        <p>
          The dog food calculator, feeding plan, and brand comparison produce
          estimates based on the information you enter and on published product
          data. They are provided for general information only and are not
          veterinary or nutritional advice. Consult your veterinarian about your
          pet&apos;s diet.
        </p>
        <p>
          Prices, bag sizes, calorie content, and availability can change and
          are controlled by the seller, not by us. Always confirm current
          pricing and product details on the Life&apos;s Abundance site before
          you buy or quote a price to someone else. We do not guarantee any
          particular feeding amount, cost, or result.
        </p>
      </LegalSection>

      <LegalSection
        id="intellectual-property"
        heading="11. Intellectual property"
      >
        <p>
          The Service — including its design, text, software, and The Sharing
          System (a Healthy Endeavors company) name and logo — is owned by us or
          our licensors and is protected by intellectual property laws. We grant
          you a limited, revocable, non-transferable license to use the Service
          for its intended purpose while these Terms are in effect.
        </p>
        <p>
          Life&apos;s Abundance names, logos, product images, and videos belong
          to Life&apos;s Abundance, Inc. or its licensors and are used under the
          permissions that apply to its independent representatives. You may not
          copy, modify, distribute, or create derivative works from our content
          or theirs except as the Service or their policies expressly allow.
        </p>
      </LegalSection>

      <LegalSection
        id="third-parties"
        heading="12. Third-party sites and products"
      >
        <p>
          The Service links to websites we do not control, including the
          Life&apos;s Abundance storefront, YouTube, and our payment provider.
          We are not responsible for their content, availability, or practices,
          and a link is not an endorsement. Purchases you make are between you
          and the seller, under the seller&apos;s terms, and any product
          question or claim should be directed to that seller.
        </p>
      </LegalSection>

      <LegalSection id="warranties" heading="13. Disclaimer of warranties">
        <p>
          The Service is provided &quot;as is&quot; and &quot;as
          available.&quot; To the fullest extent permitted by law, we disclaim
          all warranties, express or implied, including merchantability, fitness
          for a particular purpose, and non-infringement. We do not warrant that
          the Service will be uninterrupted, error-free, or free of harmful
          components, or that any estimate, statistic, or calculation will be
          accurate or complete.
        </p>
      </LegalSection>

      <LegalSection id="liability" heading="14. Limitation of liability">
        <p>
          To the fullest extent permitted by law, we are not liable for
          indirect, incidental, special, consequential, exemplary, or punitive
          damages, or for lost profits, lost income, lost data, or business
          interruption, arising out of or relating to the Service or these Terms
          — even if we have been advised of the possibility.
        </p>
        <p>
          Our total liability for all claims relating to the Service or these
          Terms will not exceed the greater of one hundred U.S. dollars ($100)
          or the amount you paid us in the twelve months before the event giving
          rise to the claim. Some jurisdictions do not allow certain
          limitations, so parts of this section may not apply to you.
        </p>
      </LegalSection>

      <LegalSection id="indemnification" heading="15. Indemnification">
        <p>
          You agree to indemnify, defend, and hold harmless The Sharing System
          (a Healthy Endeavors company) and its operator, contractors, and
          service providers from any claim, demand, loss, liability, or expense
          (including reasonable attorneys&apos; fees) arising out of: your
          marketing or messaging activities; Your Content; your violation of
          these Terms, of Life&apos;s Abundance policies, or of any law; or your
          infringement of another person&apos;s rights.
        </p>
      </LegalSection>

      <LegalSection id="termination" heading="16. Termination">
        <p>
          You may stop using the Service and close your account at any time. We
          may suspend or terminate your access, with or without notice, if you
          violate these Terms, if your account is used for spam or unlawful
          marketing, if required by law, or if continuing to provide access
          would expose us or another member to harm.
        </p>
        <p>
          If we terminate your account for a violation, you are not entitled to
          a refund of amounts already paid. Sections that by their nature should
          survive termination — including content licenses, disclaimers,
          limitation of liability, indemnification, and governing law — survive.
        </p>
      </LegalSection>

      <LegalSection id="governing-law" heading="17. Governing law and disputes">
        <p>
          These Terms are governed by the laws of the United States and of the
          state in which the operator of The Sharing System (a Healthy Endeavors
          company) is established, without regard to conflict-of-laws rules. If
          you have a dispute, please contact us first through the Support portal
          so we can try to resolve it informally. If a dispute is not resolved
          within 30 days, it will be brought exclusively in the state or federal
          courts located in that state, and you consent to their jurisdiction.
        </p>
        <p>
          Nothing in this section prevents either party from seeking injunctive
          relief to protect its intellectual property or from bringing a claim
          in small claims court where it qualifies.
        </p>
      </LegalSection>

      <LegalSection id="changes" heading="18. Changes to these terms">
        <p>
          We may update these Terms as the Service changes. When we do, we will
          post the revised Terms with a new effective date, and we will notify
          you in the app or by email if the change materially affects your
          rights or obligations. Continued use of the Service after a change
          means you accept the updated Terms.
        </p>
      </LegalSection>

      <LegalSection id="contact" heading="19. Contact us">
        <p>
          Questions about these Terms can be sent through the Support portal in
          your account or through the contact form on our home page. Include
          your name and the email address on your account so we can locate your
          records.
        </p>
      </LegalSection>
    </LegalPageShell>
  );
}
