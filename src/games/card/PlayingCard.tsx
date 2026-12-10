import { m } from 'motion/react';
import { memo, useEffect, useId, useRef, useState } from 'react';
import { cn } from '@/ui/cn';
import { EASE_OUT } from '@/ui/motion';
import { isRed, rankOf, RANKS, SUITS, suitOf, type CardId } from './poker';

/**
 * Real-looking playing cards drawn as SVG (no image downloads): corner indices, the classic pip
 * layouts for 2–10, a big ace, framed court cards and a patterned back. Cards are dealt in (slide +
 * settle) and turned over with a 3D flip; motion is skipped for users who prefer reduced motion
 * (MotionConfig reducedMotion="user" at the app root).
 */

// ------------------------------------------------------------------ suit shapes (100×100 box)
const RED = '#c8102e';
const BLACK = '#16161d';
const GOLD = '#d9a520';
const BLUE = '#1f4fa3';

function SuitShape({ suit, fill }: { suit: number; fill: string }) {
  switch (suit) {
    case 1: // heart
      return (
        <path
          fill={fill}
          d="M50 92C24 70 3 52 3 31 3 15 15 4 29 4c9 0 17 5 21 13C54 9 62 4 71 4c14 0 26 11 26 27 0 21-21 39-47 61Z"
        />
      );
    case 2: // diamond
      return <path fill={fill} d="M50 2 88 50 50 98 12 50Z" />;
    case 3: // club
      return (
        <g fill={fill}>
          <circle cx="50" cy="27" r="21" />
          <circle cx="26" cy="57" r="21" />
          <circle cx="74" cy="57" r="21" />
          <path d="M45 50c0 22-6 36-16 47h42C61 86 55 72 55 50Z" />
        </g>
      );
    default: // spade
      return (
        <path
          fill={fill}
          d="M50 3C34 27 4 41 4 64c0 15 12 25 26 25 8 0 14-4 17-9-1 9-6 15-14 18h34c-8-3-13-9-14-18 3 5 9 9 17 9 14 0 26-10 26-25C96 41 66 27 50 3Z"
        />
      );
  }
}

/** a suit symbol centred at (x, y), `size` wide, optionally upside down (lower half of the card) */
function Pip({
  suit,
  x,
  y,
  size,
  flip,
  fill,
}: {
  suit: number;
  x: number;
  y: number;
  size: number;
  flip?: boolean;
  fill: string;
}) {
  const s = size / 100;
  return (
    <g transform={`translate(${x} ${y}) ${flip ? 'rotate(180)' : ''} scale(${s}) translate(-50 -50)`}>
      <SuitShape suit={suit} fill={fill} />
    </g>
  );
}

// pip layouts on a 250×350 card: columns L/C/R, rows from the top (y > 175 → upside down)
const L = 78;
const C = 125;
const R = 172;
const PIPS: Record<number, [number, number][]> = {
  2: [
    [C, 88],
    [C, 262],
  ],
  3: [
    [C, 88],
    [C, 175],
    [C, 262],
  ],
  4: [
    [L, 88],
    [R, 88],
    [L, 262],
    [R, 262],
  ],
  5: [
    [L, 88],
    [R, 88],
    [C, 175],
    [L, 262],
    [R, 262],
  ],
  6: [
    [L, 88],
    [R, 88],
    [L, 175],
    [R, 175],
    [L, 262],
    [R, 262],
  ],
  7: [
    [L, 88],
    [R, 88],
    [C, 131],
    [L, 175],
    [R, 175],
    [L, 262],
    [R, 262],
  ],
  8: [
    [L, 88],
    [R, 88],
    [C, 131],
    [L, 175],
    [R, 175],
    [C, 219],
    [L, 262],
    [R, 262],
  ],
  9: [
    [L, 88],
    [R, 88],
    [L, 146],
    [R, 146],
    [C, 175],
    [L, 204],
    [R, 204],
    [L, 262],
    [R, 262],
  ],
  10: [
    [L, 88],
    [R, 88],
    [C, 117],
    [L, 146],
    [R, 146],
    [L, 204],
    [R, 204],
    [C, 233],
    [L, 262],
    [R, 262],
  ],
};

const SERIF = "Georgia, 'Times New Roman', 'Noto Serif', serif";

/** headwear for the court cards: crown (K), tiara (Q), cap with a feather (J) */
function Headwear({ rank, color }: { rank: string; color: string }) {
  if (rank === 'K')
    return (
      <path
        d="M96 98 92 66l17 16 16-26 16 26 17-16-4 32Z"
        fill={GOLD}
        stroke={color}
        strokeWidth="3"
        strokeLinejoin="round"
      />
    );
  if (rank === 'Q')
    return (
      <g stroke={color} strokeWidth="3" strokeLinejoin="round">
        <path d="M100 98c2-14 12-24 25-24s23 10 25 24Z" fill={GOLD} />
        <circle cx="125" cy="70" r="6" fill={RED} />
      </g>
    );
  return (
    <g stroke={color} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round">
      <path d="M98 98c4-16 14-22 27-22s23 6 27 22Z" fill={BLUE} />
      <path d="M140 80c10-14 22-16 30-12-9 3-17 9-24 18" fill={GOLD} />
    </g>
  );
}

function Face({ card }: { card: CardId }) {
  const suit = suitOf(card);
  const rank = RANKS[rankOf(card)];
  const color = isRed(card) ? RED : BLACK;
  const isCourt = rank === 'J' || rank === 'Q' || rank === 'K';
  const index = (
    <g>
      <text
        x="27"
        y="54"
        textAnchor="middle"
        fontFamily={SERIF}
        fontWeight="700"
        fontSize={rank === '10' ? 40 : 48}
        letterSpacing={rank === '10' ? -4 : 0}
        fill={color}
      >
        {rank}
      </text>
      <Pip suit={suit} x={27} y={80} size={28} fill={color} />
    </g>
  );
  return (
    <svg viewBox="0 0 250 350" className="size-full" aria-hidden>
      <rect x="2" y="2" width="246" height="346" rx="20" fill="#fdfcf8" stroke="#d4d1c7" strokeWidth="3" />
      {index}
      <g transform="rotate(180 125 175)">{index}</g>
      {rank === 'A' ? (
        <>
          <Pip suit={suit} x={C} y={175} size={suit === 0 ? 128 : 104} fill={color} />
          {suit === 0 && (
            <circle cx={C} cy={175} r="78" fill="none" stroke={color} strokeWidth="2" opacity="0.35" />
          )}
        </>
      ) : isCourt ? (
        <g>
          <rect
            x="52"
            y="44"
            width="146"
            height="262"
            rx="10"
            fill="#fbf2d9"
            stroke={color}
            strokeWidth="3"
          />
          <rect x="60" y="52" width="130" height="246" rx="6" fill="none" stroke={GOLD} strokeWidth="2" />
          <line x1="60" y1="175" x2="190" y2="175" stroke={color} strokeWidth="2" opacity="0.5" />
          {[false, true].map((flip) => (
            <g key={String(flip)} transform={flip ? 'rotate(180 125 175)' : undefined}>
              <Headwear rank={rank} color={color} />
              <text
                x="125"
                y="162"
                textAnchor="middle"
                fontFamily={SERIF}
                fontWeight="700"
                fontSize="66"
                fill={color}
              >
                {rank}
              </text>
              <Pip suit={suit} x={80} y={78} size={26} fill={color} />
            </g>
          ))}
        </g>
      ) : (
        (PIPS[Number(rank)] ?? []).map(([x, y], i) => (
          <Pip
            key={i}
            suit={suit}
            x={x}
            y={y}
            size={Number(rank) >= 9 ? 42 : 48}
            flip={y > 175}
            fill={color}
          />
        ))
      )}
    </svg>
  );
}

function Back() {
  const raw = useId();
  const id = `cb${raw.replace(/[^a-zA-Z0-9]/g, '')}`;
  return (
    <svg viewBox="0 0 250 350" className="size-full" aria-hidden>
      <defs>
        <pattern id={id} width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
          <rect width="22" height="22" fill="#7a1430" />
          <rect
            x="3"
            y="3"
            width="16"
            height="16"
            fill="none"
            stroke="#f3d9a4"
            strokeWidth="1.6"
            opacity="0.55"
          />
          <circle cx="11" cy="11" r="2.2" fill="#f3d9a4" opacity="0.7" />
        </pattern>
      </defs>
      <rect x="2" y="2" width="246" height="346" rx="20" fill="#fdfcf8" stroke="#d4d1c7" strokeWidth="3" />
      <rect x="16" y="16" width="218" height="318" rx="12" fill={`url(#${id})`} />
      <rect x="16" y="16" width="218" height="318" rx="12" fill="none" stroke="#5a0f24" strokeWidth="3" />
      <circle cx="125" cy="175" r="34" fill="#7a1430" stroke="#f3d9a4" strokeWidth="3" />
      <path d="M125 150l6 17 18 1-14 11 5 17-15-10-15 10 5-17-14-11 18-1Z" fill="#f3d9a4" />
    </svg>
  );
}

const MemoFace = memo(Face);

const SIZES = {
  xs: 'w-7',
  sm: 'w-9',
  md: 'w-[3.25rem]',
  lg: 'w-[4.75rem]',
  xl: 'w-24',
} as const;
export type CardSize = keyof typeof SIZES;

const EASE = EASE_OUT;

/**
 * A playing card. `card == null` draws an empty slot; `hidden` shows the back (and turns the card
 * over when it changes). With `deal`, the card slides in from the dealer first and is turned face up
 * after `delay` seconds; `mucked` pushes a folded hand away.
 */
export function PlayingCard({
  card,
  size = 'md',
  hidden,
  deal,
  delay = 0,
  mucked,
  className,
}: {
  card: CardId | null;
  size?: CardSize;
  hidden?: boolean;
  deal?: boolean;
  delay?: number;
  mucked?: boolean;
  className?: string;
}) {
  const firstFlip = useRef(true);
  // A dealt card lands face down and turns over afterwards. The face/back swap is an opacity
  // transition, which never runs on the first render, so the card first renders face down and only
  // then (two frames later) switches to its real side; otherwise it slid in as an empty space (or,
  // on Safari, with its face mirrored) until halfway through the flip.
  const [settled, setSettled] = useState(!deal);
  useEffect(() => {
    if (settled) return;
    let inner = 0;
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => setSettled(true));
    });
    return () => {
      cancelAnimationFrame(outer);
      cancelAnimationFrame(inner);
    };
  }, [settled]);
  const dims = cn('relative inline-block aspect-[5/7] shrink-0', SIZES[size], className);
  if (card == null)
    return (
      <span className={cn(dims, 'rounded-[12%/9%] border-2 border-dashed border-white/25')} aria-hidden />
    );
  const faceUp = !hidden;
  const showFace = settled && faceUp && !mucked;
  const flipDelay = deal && firstFlip.current ? delay + 0.26 : 0;
  const swapAt = flipDelay + FLIP_S / 2;
  const label = `${RANKS[rankOf(card)]}${SUITS[suitOf(card)]}`;
  return (
    <m.span
      className={cn(dims, '[perspective:600px]')}
      aria-label={faceUp ? label : 'card'}
      data-testid={faceUp ? 'playing-card' : undefined}
      role="img"
      // full transform strings (GPU-composited) rather than x/y/rotate shorthands
      initial={deal ? { opacity: 0, transform: 'translate(10px, -46px) rotate(-10deg) scale(0.8)' } : false}
      animate={
        mucked
          ? { opacity: 0.55, transform: 'translate(0px, -10px) rotate(6deg) scale(0.92)' }
          : { opacity: 1, transform: 'translate(0px, 0px) rotate(0deg) scale(1)' }
      }
      transition={{ duration: 0.34, ease: EASE, delay }}
    >
      <m.span
        className="absolute inset-0 [transform-style:preserve-3d]"
        // dealt cards arrive face down and are turned over just after landing; later flips are instant
        initial={deal ? { transform: 'rotateY(180deg)' } : false}
        animate={{ transform: showFace ? 'rotateY(0deg)' : 'rotateY(180deg)' }}
        transition={{ duration: FLIP_S, ease: EASE, delay: flipDelay }}
        onAnimationComplete={() => (firstFlip.current = false)}
      >
        {/*
          Safari ignores backface-visibility inside these animated 3D layers (the back painted over the
          face), so each side also fades in or out exactly when the card is edge-on, half way through.
        */}
        <span
          className="absolute inset-0 drop-shadow-[0_2px_3px_rgb(0_0_0/.35)] [-webkit-backface-visibility:hidden] [backface-visibility:hidden]"
          style={{ opacity: showFace ? 1 : 0, transition: `opacity 0s linear ${swapAt}s` }}
        >
          <MemoFace card={card} />
        </span>
        <span
          className="absolute inset-0 [transform:rotateY(180deg)] drop-shadow-[0_2px_3px_rgb(0_0_0/.35)] [-webkit-backface-visibility:hidden] [backface-visibility:hidden]"
          style={{ opacity: showFace ? 0 : 1, transition: `opacity 0s linear ${swapAt}s` }}
        >
          <Back />
        </span>
      </m.span>
    </m.span>
  );
}

/** a face-down card (the back only), e.g. for cards dealt on a real table in physical mode */
/** seconds a card takes to turn over */
const FLIP_S = 0.42;

export function CardBack({ size = 'sm', className }: { size?: CardSize; className?: string }) {
  return (
    <span
      className={cn(
        'relative inline-block aspect-[5/7] shrink-0 drop-shadow-[0_2px_3px_rgb(0_0_0/.35)]',
        SIZES[size],
        className,
      )}
      aria-hidden
    >
      <Back />
    </span>
  );
}

/** a suit symbol (♠ ♥ ♦ ♣ by suit index 0–3) drawn with the card's own shapes; black suits use the text colour */
export function SuitIcon({
  suit,
  size = 20,
  className,
}: {
  suit: number;
  size?: number;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} className={cn('shrink-0', className)} aria-hidden>
      <SuitShape suit={suit} fill={suit === 1 || suit === 2 ? RED : 'currentColor'} />
    </svg>
  );
}
