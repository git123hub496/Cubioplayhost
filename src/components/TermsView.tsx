import React, { useEffect } from 'react';
import { FileText } from 'lucide-react';
import { FullScreenGlassShell } from './FullScreenGlassShell';
import { TOS_VERSION } from '../services/tosService';
import { syncLiquidGlassDocumentState } from '../services/liquidGlassService';

const SECTIONS: Array<{ title: string; body: string[] }> = [
  {
    title: '1. Agreeing to these terms',
    body: [
      'By creating an account, signing in, or using Cubio (cubioplay.com), you agree to these Terms of Service. If you do not agree, please do not use Cubio.',
      'If you are under 13, or under the age of digital consent where you live, you need a parent or guardian to agree on your behalf.',
    ],
  },
  {
    title: '2. Maps, worlds, and other player creations are not ours',
    body: [
      'Cubio lets players build and publish maps, worlds, add-ons, plugins, sounds, avatars, names, and chat messages. All of that content is made by players. It does not reflect the opinions, views, or endorsement of Cubio or its team.',
      'We do not review everything before it appears. If you see something that breaks these terms, tell us and we will look at it.',
    ],
  },
  {
    title: '3. Your account',
    body: [
      'You are responsible for your username and password and for what happens under your account. Do not share your password. Do not pretend to be another player or to be Cubio or its team.',
      'Cubio may reset, rename, or remove an account that breaks these terms.',
    ],
  },
  {
    title: '4. What you may not do',
    body: [
      'Do not post or share content that is hateful, harassing, sexually explicit, graphic, or that targets or threatens people. Do not post anyone\'s private information.',
      'Do not cheat leaderboards, world records, or verification; do not try to break, overload, scrape, or gain access to parts of Cubio you are not meant to reach; and do not use Cubio to spread malware or spam.',
    ],
  },
  {
    title: '5. Chat',
    body: [
      'Chat is for friendly play. Messages in chat are deleted automatically every night at midnight (Central Time). Do not rely on chat to keep anything important.',
      'You are responsible for what you send, including maps, links, and invites. Messages may be filtered, and the team may remove messages or restrict chat for people who break these terms.',
    ],
  },
  {
    title: '6. Your content and our license to show it',
    body: [
      'You keep ownership of what you make. By publishing it on Cubio you give us permission to host, display, and let other players play and remix it on Cubio, including inside embeds (cubioplay.com/embed/…) that other people place on their own sites.',
      'Only publish things you have the right to share.',
    ],
  },
  {
    title: '7. Embedding',
    body: [
      'Published maps can be embedded on other sites using the /embed/ link of the map. The rest of Cubio is not allowed to be embedded or framed. Embedded maps show the map name and creator, and link back to Cubio.',
    ],
  },
  {
    title: '8. Warnings, moderation, and monitoring',
    body: [
      'The Cubio team may send warnings or notices to your device while you are signed in, and may view and manage stored game data (maps, accounts, and other records) to keep Cubio working and safe, including moving content between accounts or removing it.',
    ],
  },
  {
    title: '9. No guarantees',
    body: [
      'Cubio is provided "as is". We try to keep it running, but we cannot promise it will always be available, error-free, or that your saves will never be lost. To the extent the law allows, Cubio and its team are not liable for losses that come from using it.',
    ],
  },
  {
    title: '10. Changes',
    body: [
      'We may update these terms. When we make an important change you will be asked to agree again. Continuing to use Cubio after that means you accept the new terms.',
    ],
  },
];

export const TermsText: React.FC = () => (
  <div className="space-y-5 text-sm leading-relaxed">
    {SECTIONS.map((s) => (
      <section key={s.title} className="space-y-1.5">
        <h2 className="text-base font-black">{s.title}</h2>
        {s.body.map((p, i) => (
          <p key={i} className="font-medium opacity-90">
            {p}
          </p>
        ))}
      </section>
    ))}
    <p className="text-xs font-bold opacity-60">Version {TOS_VERSION}</p>
  </div>
);

interface TermsViewProps {
  onBack?: () => void;
}

/** Public page at /terms. */
export const TermsView: React.FC<TermsViewProps> = ({ onBack }) => {
  useEffect(() => {
    syncLiquidGlassDocumentState();
  }, []);

  return (
    <FullScreenGlassShell
      title="Terms of Service"
      subtitle="Please read before using Cubio"
      icon={<FileText className="w-5 h-5" />}
      onBack={onBack}
      maxWidthClass="max-w-3xl"
    >
      <div className="rounded-3xl backdrop-blur-2xl bg-white/55 dark:bg-white/10 border border-white/70 dark:border-white/15 p-5 sm:p-8 shadow-lg">
        <TermsText />
      </div>
    </FullScreenGlassShell>
  );
};
