import { createFileRoute } from "@tanstack/react-router";

import {
  LegalCallout,
  LegalList,
  LegalPageShell,
  LegalSection,
  type LegalTocItem,
} from "@/components/legal/LegalPageShell";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy Policy — The Sharing System" },
      {
        name: "description",
        content:
          "How The Sharing System collects, uses, and protects member and prospect information, including our text message (SMS) consent and opt-out policy.",
      },
      {
        property: "og:title",
        content: "Privacy Policy — The Sharing System",
      },
      {
        property: "og:description",
        content:
          "How we collect, use, and protect your information, including text message consent, opt-out instructions, and our no-sharing policy for mobile numbers.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: PrivacyPolicyPage,
});

const EFFECTIVE_DATE = "December 18, 2026";

const TOC: LegalTocItem[] = [
  { id: "overview", label: "Overview" },
  { id: "information-you-provide", label: "Information you provide" },
  { id: "information-collected", label: "Information collected automatically" },
  { id: "how-we-use", label: "How we use information" },
  { id: "text-messaging", label: "Text messaging (SMS)" },
  { id: "cookies", label: "Cookies and local storage" },
  { id: "sharing", label: "When we share information" },
  { id: "retention", label: "Data retention" },
  { id: "security", label: "Security" },
  { id: "your-rights", label: "Your choices and rights" },
  { id: "children", label: "Children's privacy" },
  { id: "third-parties", label: "Third-party links" },
  { id: "changes", label: "Changes to this policy" },
  { id: "contact", label: "Contact us" },
];

function PrivacyPolicyPage() {
  return (
    <LegalPageShell
      title="Privacy Policy"
      summary="This policy explains what information The Sharing System (a Healthy Endeavors company) collects, how we use it, who we share it with, and the choices you have — including how we handle mobile phone numbers and text message (SMS) consent."
      effectiveDate={EFFECTIVE_DATE}
      current="privacy"
      toc={TOC}
    >
      <LegalSection id="overview" heading="1. Overview">
        <p>
          The Sharing System (a Healthy Endeavors company) (&quot;we,&quot;
          &quot;us,&quot; or &quot;our&quot;) operates thesharingsystem.biz and
          the related video library, sharing tools, dog food calculator, and
          member dashboard (together, the &quot;Service&quot;). The Service is
          used by independent Life&apos;s Abundance representatives to share
          approved videos and product information, and by the pet owners and
          prospects who visit the pages those representatives share.
        </p>
        <p>
          This policy applies to the Service and to any text message, email, or
          in-app notice we send. It does not apply to websites we do not
          operate, including the Life&apos;s Abundance storefront and YouTube.
        </p>
        <p>
          By creating an account or using the Service, you agree to the
          collection and use of information described here. If you do not agree,
          please do not use the Service.
        </p>
      </LegalSection>

      <LegalSection
        id="information-you-provide"
        heading="2. Information you provide"
      >
        <LegalList>
          <li>
            <strong className="font-semibold text-foreground">
              Account details
            </strong>{" "}
            — your name, email address, mobile phone number, password (stored
            only as a one-way hash), optional Life&apos;s Abundance Field
            Representative ID, and optional profile photo.
          </li>
          <li>
            <strong className="font-semibold text-foreground">
              Content you create
            </strong>{" "}
            — videos you submit, testimonials and reviews you write, release
            forms and electronic signatures, support tickets and replies, and
            notes exchanged with our team.
          </li>
          <li>
            <strong className="font-semibold text-foreground">
              Calculator and plan data
            </strong>{" "}
            — pet names, breed, age, sex, weight, activity level, selected food
            system and bag size, supplement choice, saved pets, saved plans, and
            the restore codes that reopen a plan.
          </li>
          <li>
            <strong className="font-semibold text-foreground">
              Payment information
            </strong>{" "}
            — Share Plus subscriptions are processed by our payment provider. We
            receive subscription status, plan, billing period, and the brand and
            last four digits of the card. We never receive or store your full
            card number.
          </li>
          <li>
            <strong className="font-semibold text-foreground">
              Information about others
            </strong>{" "}
            — if you enter a prospect&apos;s name, email, or phone number, or
            upload a release form signed by someone else, you confirm you have
            that person&apos;s permission to do so.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection
        id="information-collected"
        heading="3. Information collected automatically"
      >
        <p>
          When you or a visitor opens the Service, we record limited technical
          and usage information:
        </p>
        <LegalList>
          <li>
            Pages viewed, videos watched, and clicks on &quot;Learn More,&quot;
            &quot;Shop Now,&quot; and &quot;Copy Link&quot; buttons, with
            timestamps.
          </li>
          <li>
            Device and browser type, operating system, referring page, and an
            approximate location derived from IP address (city/region level).
          </li>
          <li>
            An anonymous visitor identifier stored in the visitor&apos;s browser
            so that repeat visits to a shared page can be counted. This
            identifier is not linked to a name, email, or phone number unless
            the visitor chooses to contact the representative.
          </li>
          <li>
            Sign-in events and account activity used to keep accounts secure and
            to show members their own sharing statistics.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection id="how-we-use" heading="4. How we use information">
        <LegalList>
          <li>Create, authenticate, and secure your account.</li>
          <li>
            Operate the features you use: the video library, sharing links,
            saved pets and plans, the calculator, statistics, messages, support,
            and promotions.
          </li>
          <li>
            Send service messages — password resets, security alerts, support
            replies, subscription and billing notices, and reminders about your
            account.
          </li>
          <li>
            Send promotional messages about features, training, and member
            promotions where you have opted in, and only as described in Section
            5.
          </li>
          <li>
            Measure how the Service is used so we can improve content, features,
            and performance, and calculate promotion and contest standings.
          </li>
          <li>
            Detect, prevent, and investigate fraud, abuse, spam, and violations
            of our Terms &amp; Conditions.
          </li>
          <li>Comply with legal obligations and enforce our agreements.</li>
        </LegalList>
        <p>
          We do not use your information for automated decision-making that
          produces legal or similarly significant effects, and we do not sell
          personal information.
        </p>
      </LegalSection>

      <LegalSection
        id="text-messaging"
        heading="5. Text messaging (SMS) and mobile information"
      >
        <LegalCallout title="Text message consent and opt-out">
          <p>
            By providing your mobile phone number and opting in — when you
            create an account, add a number to your profile, or submit a form
            that asks for it — you consent to receive text messages from The
            Sharing System (a Healthy Endeavors company) at that number. Message
            frequency varies. Message and data rates may apply. Reply{" "}
            <strong className="text-foreground">STOP</strong> at any time to
            cancel, or reply <strong className="text-foreground">HELP</strong>{" "}
            for help. Consent is not a condition of membership or of any
            purchase.
          </p>
        </LegalCallout>
        <p>
          <strong className="font-semibold text-foreground">
            What we text about.
          </strong>{" "}
          Service messages include account verification, password resets,
          security alerts, support replies, subscription and billing notices,
          and reminders about plans or pets you saved. Promotional messages —
          new features, training, and member promotions — are sent only to
          members who have opted in to them. Service messages are typically no
          more than four per month; promotional messages are typically no more
          than eight per month.
        </p>
        <p>
          <strong className="font-semibold text-foreground">
            How to opt out.
          </strong>{" "}
          Reply STOP to any message to stop texts from that program, reply HELP
          for help, or remove your number in your profile. Opt-out requests are
          honored promptly and in any event within 24 hours. Opting out of text
          messages does not affect email or in-app messages, and you can opt
          back in at any time by updating your profile.
        </p>
        <p>
          <strong className="font-semibold text-foreground">
            We do not share your mobile information.
          </strong>{" "}
          We do not sell, rent, or share your mobile phone number, your SMS
          consent, or your opt-in data with any third party or affiliate for
          their own marketing or promotional purposes. Mobile information is
          shared only with the messaging and infrastructure providers that
          transmit messages on our behalf, and only so they can deliver the
          messages you agreed to receive.
        </p>
        <p>
          <strong className="font-semibold text-foreground">
            Carriers and delivery.
          </strong>{" "}
          Mobile carriers are not liable for delayed or undelivered messages.
          Delivery is subject to effective transmission from your network
          operator and is not guaranteed.
        </p>
        <p>
          <strong className="font-semibold text-foreground">
            Prospects and third parties.
          </strong>{" "}
          The Service does not send text messages to your prospects on your
          behalf. If you text a prospect yourself, you are solely responsible
          for obtaining any consent the law requires and for honoring their
          opt-out requests. See Section 5 of our Terms &amp; Conditions.
        </p>
      </LegalSection>

      <LegalSection id="cookies" heading="6. Cookies and local storage">
        <p>
          We use a small number of first-party cookies and browser storage
          entries, not third-party advertising cookies:
        </p>
        <LegalList>
          <li>
            <strong className="font-semibold text-foreground">
              Session cookies
            </strong>{" "}
            keep you signed in and protect your account.
          </li>
          <li>
            <strong className="font-semibold text-foreground">
              Local and session storage
            </strong>{" "}
            remember calculator entries, saved plans and restore codes,
            favorites, dismissed notices, and your anonymous visitor identifier.
          </li>
          <li>
            <strong className="font-semibold text-foreground">
              Analytics events
            </strong>{" "}
            are recorded in our own database to produce the statistics shown to
            members and admins.
          </li>
        </LegalList>
        <p>
          You can clear this storage at any time through your browser settings.
          Clearing it signs you out and removes locally saved calculator data.
        </p>
      </LegalSection>

      <LegalSection id="sharing" heading="7. When we share information">
        <p>We share information only in these circumstances:</p>
        <LegalList>
          <li>
            <strong className="font-semibold text-foreground">
              Service providers
            </strong>{" "}
            that host our infrastructure, database, authentication, file
            storage, payments, email, and text messaging. They may use the
            information only to provide those services to us.
          </li>
          <li>
            <strong className="font-semibold text-foreground">
              Other members and admins, as designed
            </strong>{" "}
            — content you submit for review, testimonials you publish, and
            leaderboard standings in a promotion are visible to our team and,
            where you publish them, to other members and visitors.
          </li>
          <li>
            <strong className="font-semibold text-foreground">
              Legal and safety
            </strong>{" "}
            — when we believe in good faith that disclosure is required by law,
            legal process, or a carrier or regulator inquiry, or is necessary to
            protect rights, safety, or the integrity of the Service.
          </li>
          <li>
            <strong className="font-semibold text-foreground">
              Business transfer
            </strong>{" "}
            — if the Service is sold or transferred, information may transfer as
            part of that transaction, subject to this policy.
          </li>
          <li>
            <strong className="font-semibold text-foreground">
              At your direction
            </strong>{" "}
            — for example, when you ask us to share a plan or a release form.
          </li>
        </LegalList>
        <p>
          We never sell personal information, and we never share mobile opt-in
          data with third parties or affiliates for their own marketing.
        </p>
      </LegalSection>

      <LegalSection id="retention" heading="8. Data retention">
        <LegalList>
          <li>
            Account and profile information is kept while your account is open
            and for up to 90 days after deletion, so the deletion can be
            completed and disputes resolved.
          </li>
          <li>
            Saved pets, saved plans, and restore codes are kept until you delete
            them or your account, or until 24 months of inactivity.
          </li>
          <li>
            Sharing statistics are kept while your account is open so you can
            see your history; promotion standings are kept for the duration of
            the promotion and its prize administration.
          </li>
          <li>
            Support tickets and release forms are kept for up to three years for
            record-keeping and legal compliance.
          </li>
          <li>
            Aggregated or de-identified data that can no longer identify you may
            be kept indefinitely.
          </li>
        </LegalList>
      </LegalSection>

      <LegalSection id="security" heading="9. Security">
        <p>
          We protect information with encryption in transit, hashed passwords,
          and database access rules that scope each member&apos;s data to that
          member. No method of transmission or storage is completely secure, so
          we cannot guarantee absolute security. If we learn of a breach
          affecting your personal information, we will notify you and any
          regulator as required by law.
        </p>
      </LegalSection>

      <LegalSection id="your-rights" heading="10. Your choices and rights">
        <p>You can, at any time:</p>
        <LegalList>
          <li>
            Review and correct your name, email, phone number, and profile
            details.
          </li>
          <li>
            Delete saved pets and plans, and clear locally stored calculator
            data.
          </li>
          <li>
            Opt out of text messages by replying STOP or removing your number.
          </li>
          <li>
            Unsubscribe from promotional email using the link in the message.
          </li>
          <li>
            Request a copy of your personal information, or request deletion of
            your account and associated data.
          </li>
        </LegalList>
        <p>
          Depending on where you live, you may have additional rights — for
          example, under the California Consumer Privacy Act as amended, or
          comparable state laws — including the right to know, access, correct,
          delete, and obtain a portable copy of your information, and the right
          to be free from discrimination for exercising those rights. We do not
          sell personal information and do not share it for cross-context
          behavioral advertising, so no opt-out of sale or sharing is required.
        </p>
        <p>
          To exercise a right, contact us through the Support portal in your
          account or the contact form on our home page. We may need to verify
          your identity before acting on a request, and we will respond within
          the time required by applicable law.
        </p>
      </LegalSection>

      <LegalSection id="children" heading="11. Children's privacy">
        <p>
          The Service is intended for adults. You must be at least 18 years old
          to create an account. The Service is not directed to children, and we
          do not knowingly collect personal information from anyone under 13. If
          we learn that we have, we will delete it.
        </p>
      </LegalSection>

      <LegalSection
        id="third-parties"
        heading="12. Third-party links and services"
      >
        <p>
          Shared pages and the Service link to websites we do not operate,
          including the Life&apos;s Abundance storefront, YouTube, and our
          payment provider. Those sites have their own privacy policies, and the
          information they collect is governed by those policies, not this one.
        </p>
      </LegalSection>

      <LegalSection id="changes" heading="13. Changes to this policy">
        <p>
          We may update this policy as the Service changes. When we do, we will
          post the revised policy with a new effective date, and we will notify
          you in the app or by email if the change materially affects how we use
          your information. Continued use of the Service after a change means
          you accept the updated policy.
        </p>
      </LegalSection>

      <LegalSection id="contact" heading="14. Contact us">
        <p>
          Questions about this policy, or requests about your information, can
          be sent through the Support portal in your account or through the
          contact form on our home page. Include your name and the email address
          on your account so we can locate your records.
        </p>
      </LegalSection>
    </LegalPageShell>
  );
}
