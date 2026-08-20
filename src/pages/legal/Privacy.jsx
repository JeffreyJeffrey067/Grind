import LegalLayout, { Section, P, UL, Ph } from './LegalLayout.jsx'
import { LEGAL } from './config.js'

export default function Privacy() {
  return (
    <LegalLayout title="Privacy Policy" updated={LEGAL.lastUpdated}>
      <Section heading="Overview">
        <P>
          Grind is a discipline and progress system. This policy explains what information Grind collects, how it is
          stored and used, and the choices you have. Grind is designed to be private by default: your data lives on your
          device first, and is synced to the cloud only when you sign in.
        </P>
        <P>
          This policy describes the actual, current behaviour of the product. It does not describe features that do not
          exist.
        </P>
      </Section>

      <Section heading="What we collect and store">
        <P>The information associated with Grind falls into three categories:</P>
        <UL
          items={[
            'Account information — when you create an account, Grind stores the email address you provide, your display name, and your onboarding state.',
            'Profile and preferences — your mantra, your language preference, and your notification and reminder settings.',
            'Your content — the goals, habits, entries (your logged progress), milestones, and standard adjustments you create.',
          ]}
        />
        <P>
          We do not collect information you do not choose to enter. Grind does not request your contacts, location,
          camera, microphone, or device files, except when you explicitly choose a backup file to import.
        </P>
      </Section>

      <Section heading="How your data is stored">
        <P>
          Grind is <strong className="text-zinc-200">local-first</strong>. Your goals, habits, entries, milestones and
          adjustments are stored on your device using IndexedDB, so the app works fully offline. Some preferences (such
          as your language) are stored in your browser&rsquo;s local storage.
        </P>
        <P>
          When you sign in, your data is synchronised to Grind&rsquo;s cloud database, which is provided by Supabase
          (PostgreSQL). This allows your data to follow you across devices and to be recovered if you reinstall.
        </P>
      </Section>

      <Section heading="Third-party services">
        <UL
          items={[
            'Supabase — provides authentication and the cloud database used for sync. Supabase processes your account information and synced data on our behalf.',
            'Google Fonts — the Inter and Sora typefaces are loaded from Google Fonts.',
            'Coach (optional) — if you use the optional Coach feature, a summary of your data is sent to Grind&rsquo;s Coach service to generate feedback. If you do not use Coach, no such request is made.',
          ]}
        />
        <P>
          These are the only third-party services the product uses. No other trackers, advertising SDKs, or analytics
          providers are present.
        </P>
      </Section>

      <Section heading="Analytics, cookies and advertising">
        <P>
          Grind does <strong className="text-zinc-200">not</strong> use third-party analytics, advertising, or marketing
          cookies. We do not run ads, and we do not sell or share your information with advertisers or data brokers.
        </P>
      </Section>

      <Section heading="How we use your information">
        <P>We use the information described above only to:</P>
        <UL
          items={[
            'Provide and operate Grind (including calculating your progress, standards, streaks and goals).',
            'Synchronise your data across your devices when you sign in.',
            'Provide the optional Coach feature when you request it.',
          ]}
        />
        <P>We do not use your data to build advertising profiles or to make automated decisions about you.</P>
      </Section>

      <Section heading="Data sharing and selling">
        <P>
          We do not sell your personal information. We do not share it except with the service providers listed above,
          and only to the extent necessary to provide the service (for example, Supabase storing your synced data).
        </P>
      </Section>

      <Section heading="Data retention">
        <P>
          Your locally stored data remains on your device until you delete it or clear your browser storage. Synced data
          remains in the cloud until you delete it or your account. You can export a complete copy of your data at any
          time from Settings, and you can delete individual habits, goals and entries from within the app.
        </P>
      </Section>

      <Section heading="Account deletion">
        <P>
          Grind does not currently expose an in-app account-deletion button. To request deletion of your account and
          synced data, contact us at <Ph value={LEGAL.contactEmail} label="contact email" /> and we will process your request. You can
          remove all local data yourself by clearing your browser data or re-importing an empty state.
        </P>
      </Section>

      <Section heading="Your rights">
        <P>
          Depending on where you live, you may have rights to access, correct, export, or delete your personal
          information. Grind supports export directly in Settings. For any other request, contact us at{' '}
          <Ph value={LEGAL.contactEmail} label="contact email" />.
        </P>
      </Section>

      <Section heading="Children">
        <P>
          Grind is not directed at children under 13, and we do not knowingly collect personal information from them.
        </P>
      </Section>

      <Section heading="Changes to this policy">
        <P>
          If we change this policy, we will update the date at the top of this page. Material changes will be reflected
          here. Continued use of Grind after a change means you accept the revised policy.
        </P>
      </Section>

      <Section heading="Contact">
        <P>
          Questions about this policy can be sent to <Ph value={LEGAL.contactEmail} label="contact email" />.
        </P>
      </Section>
    </LegalLayout>
  )
}
