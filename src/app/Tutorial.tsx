import { AnimatePresence, m } from 'motion/react';
import { useState, type ComponentType } from 'react';
import { useT } from '@/i18n';
import { IconGlobe, IconPhone, IconSparkles } from '@/ui/icons';
import { Button } from '@/ui/kit';
import { useSettings } from './settings';

function IconHold({ size = 20 }: { size?: number }) {
  return (
    <span aria-hidden style={{ fontSize: size }}>
      👆
    </span>
  );
}

const SLIDES: { icon: ComponentType<{ size?: number }>; k: string }[] = [
  { icon: IconSparkles, k: 'tut.1' },
  { icon: IconGlobe, k: 'tut.2' },
  { icon: IconPhone, k: 'tut.3' },
  { icon: IconHold, k: 'tut.4' },
];

/** First-run in-app tutorial (can be replayed from settings). */
export function Tutorial() {
  const t = useT();
  const seen = useSettings((s) => s.tutorialSeen);
  const set = useSettings((s) => s.set);
  const [i, setI] = useState(0);
  if (seen) return null;
  const last = i === SLIDES.length - 1;
  const slide = SLIDES[i]!;
  const Icon = slide.icon;
  return (
    <div
      className="fixed inset-0 z-[60] flex items-end justify-center bg-[var(--scrim)] p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal
      aria-labelledby="tutorial-title"
      data-testid="tutorial"
    >
      <div className="safe-bottom border-hairline bg-surface shadow-lift animate-pop flex w-full max-w-lg flex-col items-center gap-4 rounded-[28px] border p-6 text-center">
        <AnimatePresence mode="wait">
          <m.div
            key={i}
            className="flex flex-col items-center gap-4"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6, transition: { duration: 0.12 } }}
            transition={{ duration: 0.22 }}
          >
            <span className="bg-brand/15 text-brand grid size-20 place-items-center rounded-3xl">
              <Icon size={40} />
            </span>
            <h2 id="tutorial-title" className="text-2xl font-black">
              {t(`${slide.k}.title`)}
            </h2>
            <p className="text-muted leading-8">{t(`${slide.k}.body`)}</p>
          </m.div>
        </AnimatePresence>
        <div className="flex gap-1.5" aria-hidden>
          {SLIDES.map((_, j) => (
            <span
              key={j}
              className={`h-2 rounded-full transition-all duration-300 ${j === i ? 'bg-brand w-6' : 'bg-border w-2'}`}
            />
          ))}
        </div>
        <div className="grid w-full grid-cols-2 gap-2">
          <Button variant="ghost" onClick={() => set({ tutorialSeen: true })} data-testid="tutorial-skip">
            {t('tut.skip')}
          </Button>
          <Button
            onClick={() => (last ? set({ tutorialSeen: true }) : setI(i + 1))}
            data-testid="tutorial-next"
          >
            {last ? t('tut.go') : t('tut.next')}
          </Button>
        </div>
      </div>
    </div>
  );
}
