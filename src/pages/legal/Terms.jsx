import LegalLayout, { Section, P, UL, Ph } from './LegalLayout.jsx'
import { LEGAL } from './config.js'

export default function Terms() {
  return (
    <LegalLayout title="Terms of Service" updated={LEGAL.lastUpdated}>
      <Section heading="Acceptance of these terms">
        <P>
          By accessing or using Grind, you agree to these Terms of Service. If you do not agree, do not use Grind. These
          terms apply to all users, whether or not you create an account.
        </P>
      </Section>

      <Section heading="What Grind is">
        <P>
          Grind is a discipline and progress system: it lets you define goals and habits, record your progress, and
          receive feedback (such as standard changes and recovery suggestions) based on the data you log. Grind is a
          tool for personal discipline. It is not medical, psychological, or financial advice.
        </P>
      </Section>

      <Section heading="Your account">
        <P>
          You are responsible for keeping your account credentials secure and for all activity that occurs under your
          account. You agree to provide accurate information. Grind may suspend or terminate accounts that violate these
          terms.
        </P>
      </Section>

      <Section heading="Acceptable use">
        <P>You agree not to:</P>
        <UL
          items={[
            'Use Grind to store or transmit unlawful, harmful, or infringing content.',
            'Attempt to disrupt, attack, or gain unauthorised access to Grind or its infrastructure.',
            'Resell, sublicense, or repackage Grind or its underlying services.',
            'Attempt to reverse engineer Grind beyond what applicable law expressly permits.',
          ]}
        />
      </Section>

      <Section heading="Your data">
        <P>
          You retain ownership of the goals, habits, entries, and other content you create in Grind. You grant us a
          limited licence to store and process that content solely to provide the service (for example, syncing it to the
          cloud when you sign in). Our handling of that data is described in the Privacy Policy.
        </P>
        <P>
          Grind works offline: your data is stored on your device and synced to the cloud when you have an account. You
          can export your data at any time from Settings.
        </P>
      </Section>

      <Section heading="Offline and sync limitations">
        <P>
          Grind is designed to work offline and to synchronise when you sign in. We make no guarantee that synchronisation
          will always succeed, be error-free, or be available. It is your responsibility to keep a backup of data that
          matters to you using the export feature.
        </P>
      </Section>

      <Section heading="Intellectual property">
        <P>
          Grind, including its design, copy, and software, is owned by <Ph value={LEGAL.entityName} label="legal entity name" />. You may
          not copy or reproduce it except as permitted by law or these terms.
        </P>
      </Section>

      <Section heading="Service availability">
        <P>
          Grind is provided on an &ldquo;as is&rdquo; and &ldquo;as available&rdquo; basis. We may modify, pause, or
          discontinue features at any time. We do not guarantee that Grind will be uninterrupted, secure, or free of
          errors.
        </P>
      </Section>

      <Section heading="Termination">
        <P>
          You may stop using Grind at any time. We may suspend or terminate your access if you breach these terms. You
          can delete your local data at any time, and you can request deletion of your account and synced data as
          described in the Privacy Policy.
        </P>
      </Section>

      <Section heading="Disclaimers">
        <P>
          Grind provides feedback based on the data you enter. This feedback is not a substitute for professional advice
          of any kind. You are solely responsible for your actions and for decisions you make using Grind.
        </P>
      </Section>

      <Section heading="Limitation of liability">
        <P>
          To the maximum extent permitted by law, <Ph value={LEGAL.entityName} label="legal entity name" /> will not be liable for any
          indirect, incidental, special, or consequential damages, or for loss of data, profits, or goodwill, arising out
          of or related to your use of Grind. Our total liability will not exceed the amount you have paid us for Grind
          in the twelve months preceding the claim, or one hundred euros (€100) if you have paid nothing.
        </P>
      </Section>

      <Section heading="Changes to these terms">
        <P>
          We may update these terms from time to time. We will update the date at the top of this page when we do.
          Continued use of Grind after a change means you accept the revised terms.
        </P>
      </Section>

      <Section heading="Governing law and contact">
        <P>
          These terms are governed by the laws of <Ph value={LEGAL.jurisdiction} label="jurisdiction" />. Questions about these terms can
          be sent to <Ph value={LEGAL.contactEmail} label="contact email" />.
        </P>
      </Section>
    </LegalLayout>
  )
}
