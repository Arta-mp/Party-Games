// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { domAnimation, LazyMotion } from 'motion/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CardBack, PlayingCard } from './PlayingCard';
import { parseCard } from './poker';

const wrap = (ui: React.ReactNode) => render(<LazyMotion features={domAnimation}>{ui}</LazyMotion>);
afterEach(cleanup);

describe('PlayingCard', () => {
  it('a face-up card is labelled with its rank and suit', () => {
    wrap(<PlayingCard card={parseCard('Ah')} deal />);
    expect(screen.getByTestId('playing-card').getAttribute('aria-label')).toBe('A♥');
  });

  it('a hidden card never exposes its face to tests or screen readers', () => {
    wrap(<PlayingCard card={parseCard('Ks')} hidden />);
    expect(screen.queryByTestId('playing-card')).toBeNull();
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe('card');
  });

  it('every card draws: pips for number cards, a frame for court cards', () => {
    for (const c of ['2c', '7d', '10h', 'Js', 'Qh', 'Kd', 'As']) {
      const { container, unmount } = wrap(<PlayingCard card={parseCard(c)} />);
      const face = container.querySelector('svg')!;
      // two corner indices + the centre
      expect(face.querySelectorAll('text').length).toBeGreaterThanOrEqual(2);
      unmount();
    }
    const { container } = wrap(<PlayingCard card={parseCard('9s')} />);
    // 9 centre pips + 2 corner pips
    expect(
      container.querySelector('svg')!.querySelectorAll(':scope > g > path, :scope > g > g').length,
    ).toBeGreaterThanOrEqual(11);
  });

  it('empty slots and backs are decorative', () => {
    const { container } = wrap(
      <>
        <PlayingCard card={null} />
        <CardBack />
      </>,
    );
    expect(screen.queryByTestId('playing-card')).toBeNull();
    expect(container.querySelectorAll('[aria-hidden="true"]').length).toBeGreaterThanOrEqual(2);
  });
});
