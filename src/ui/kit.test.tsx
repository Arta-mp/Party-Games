// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Stepper } from './kit';

function Harness({ start = 5, min = 0, max = 100, step = 1 }) {
  const [v, setV] = useState(start);
  return <Stepper label="n" value={v} min={min} max={max} step={step} onChange={setV} format={String} />;
}

const value = () => Number(screen.getByTestId('stepper-value').textContent);
const plus = () => screen.getByRole('button', { name: 'n +' });
const minus = () => screen.getByRole('button', { name: 'n −' });

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Stepper (+/− with press-and-hold)', () => {
  it('a tap steps once', () => {
    render(<Harness />);
    fireEvent.pointerDown(plus(), { button: 0 });
    fireEvent.pointerUp(plus());
    fireEvent.click(plus(), { detail: 1 });
    expect(value()).toBe(6);
  });

  it('holding keeps adding up, faster over time, and stops on release', () => {
    render(<Harness />);
    fireEvent.pointerDown(plus(), { button: 0 });
    act(() => void vi.advanceTimersByTime(300));
    expect(value()).toBe(6); // not repeating yet
    act(() => void vi.advanceTimersByTime(1000));
    const held = value();
    expect(held).toBeGreaterThan(10);
    fireEvent.pointerUp(plus());
    act(() => void vi.advanceTimersByTime(1000));
    expect(value()).toBe(held);
  });

  it('holding stops at the limit', () => {
    render(<Harness start={3} min={0} max={10} />);
    fireEvent.pointerDown(minus(), { button: 0 });
    act(() => void vi.advanceTimersByTime(5000));
    expect(value()).toBe(0);
    fireEvent.pointerDown(plus(), { button: 0 });
    act(() => void vi.advanceTimersByTime(10_000));
    expect(value()).toBe(10);
  });

  it('long holds take bigger jumps but stay on the step grid', () => {
    render(<Harness start={100} min={100} max={100_000} step={50} />);
    fireEvent.pointerDown(plus(), { button: 0 });
    act(() => void vi.advanceTimersByTime(4000));
    expect(value()).toBeGreaterThan(5000);
    expect((value() - 100) % 50).toBe(0);
  });

  it('keyboard activation (click without a pointer) steps once', () => {
    render(<Harness />);
    fireEvent.click(minus(), { detail: 0 });
    expect(value()).toBe(4);
  });
});
