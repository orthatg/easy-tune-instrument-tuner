// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';
import { createTunerSession } from './tunerSession';
import { centsFromA4, sineSource } from './sineSource';
import { createTestTone } from './testTone';

beforeEach(() => {
  localStorage.clear();
  vi.useFakeTimers({
    toFake: [
      'setTimeout',
      'clearTimeout',
      'setInterval',
      'clearInterval',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'performance',
      'Date',
    ],
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

/** Render the app against a session fed by a synthetic tone, and start it. */
async function startTunerWith(cents: number) {
  const source = sineSource(centsFromA4(cents));
  const session = createTunerSession(async () => source);
  const view = render(<App session={session} testTone={createTestTone()} />);
  await act(async () => {
    fireEvent.click(screen.getByRole('button', { name: 'Start tuner' }));
  });
  await settle();
  return { ...view, source };
}

const settle = (ms = 1000) => act(() => vi.advanceTimersByTimeAsync(ms));

/** Bars flat→sharp as a string: L = lit, t = trail, . = off. */
const meter = (container: HTMLElement) =>
  [...container.querySelectorAll('.bar')]
    .map((b) => (b.classList.contains('lit') ? 'L' : b.classList.contains('trail') ? 't' : '.'))
    .join('');

/** Pitch line position as a bar index from center, or null when hidden. */
const pitchLine = (container: HTMLElement) => {
  const line = container.querySelector<HTMLElement>('.pitch-line');
  const barsPerSide = (container.querySelectorAll('.bar').length - 1) / 2;
  return line ? Number(line.style.getPropertyValue('--slot')) - barsPerSide : null;
};

const noteBadge = (container: HTMLElement) => container.querySelector('.note-display')!;

describe('tuner app', () => {
  it('shows the note, cents and lit bar for a sharp tone', async () => {
    const { container } = await startTunerWith(23);

    expect(noteBadge(container).textContent).toBe('A4');
    expect(screen.getByText('+23')).toBeTruthy();
    expect(meter(container)).toBe('......tL...');
  });

  it('puts the pitch line under the lit bar, between bar centers by the cents', async () => {
    const { container, source } = await startTunerWith(20);
    expect(pitchLine(container)).toBeCloseTo(2, 1); // 20¢ is the center of bar 2

    source.frequency = centsFromA4(-35);
    await settle();
    expect(pitchLine(container)).toBeCloseTo(-3.5, 1);
  });

  it('shows the written note for a transposing instrument and remembers the choice', async () => {
    const { container, unmount } = await startTunerWith(0);

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Bb' } });
    expect(noteBadge(container).textContent).toBe('B4');
    expect(screen.getByText('Concert A4')).toBeTruthy();

    unmount();
    const again = await startTunerWith(0);
    expect(noteBadge(again.container).textContent).toBe('B4');
  });

  it('marks the note in tune only while the center bar is lit', async () => {
    const { container, source } = await startTunerWith(2);
    expect(noteBadge(container).classList.contains('in-tune')).toBe(true);

    source.frequency = centsFromA4(30);
    await settle();
    expect(noteBadge(container).classList.contains('in-tune')).toBe(false);
  });

  it('stop releases the mic and returns to an idle meter', async () => {
    const { container, source } = await startTunerWith(23);

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
    });
    await settle(100);

    expect(source.stopped).toBe(true);
    expect(noteBadge(container).textContent).toBe('–');
    expect(meter(container)).toBe('...........');
    expect(pitchLine(container)).toBeNull();
    expect(screen.getByRole('button', { name: 'Start tuner' })).toBeTruthy();
  });

  it('plays debug test notes pushed flat or sharp without opening the mic', async () => {
    const openMic = vi.fn(() => Promise.reject(new Error('mic should not be opened')));
    const { container } = render(<App session={createTunerSession(openMic)} testTone={createTestTone()} />);

    // A pure tone keeps the bar assertions exact; jitter itself is covered in testTone.test.ts
    fireEvent.change(screen.getByRole('slider', { name: 'Jitter' }), { target: { value: '0' } });
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'A4' }));
    });
    fireEvent.change(screen.getByRole('slider', { name: 'Offset' }), { target: { value: '23' } });
    await settle();
    expect(noteBadge(container).textContent).toBe('A4');
    expect(meter(container)).toBe('......tL...');
    expect(screen.getByText('Test tone · no mic')).toBeTruthy();

    fireEvent.change(screen.getByRole('slider', { name: 'Offset' }), { target: { value: '-38' } });
    await settle();
    expect(meter(container)).toBe('.Lttt......');

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Off' }));
    });
    await settle(100);
    expect(noteBadge(container).textContent).toBe('–');
    expect(openMic).not.toHaveBeenCalled();
  });

  it('switches to horizontal bars with the same lit bar, and remembers the choice', async () => {
    const { container, unmount } = await startTunerWith(23);
    fireEvent.click(screen.getByRole('button', { name: 'Horizontal' }));
    await settle(100);

    expect(container.querySelector('.bar-meter.horizontal')).toBeTruthy();
    expect(meter(container)).toBe('......tL...');

    unmount();
    const again = render(
      <App session={createTunerSession(async () => sineSource(440))} testTone={createTestTone()} />,
    );
    expect(again.container.querySelector('.bar-meter.horizontal')).toBeTruthy();
  });

  it('keeps the screen awake while listening and lets it sleep after stop', async () => {
    const held: { released: boolean }[] = [];
    const wakeLock = {
      async request() {
        const sentinel = { released: false, release: async () => void (sentinel.released = true) };
        held.push(sentinel);
        return sentinel;
      },
    };
    Object.defineProperty(navigator, 'wakeLock', { value: wakeLock, configurable: true });
    try {
      await startTunerWith(0);
      expect(held.filter((s) => !s.released)).toHaveLength(1);

      await act(async () => {
        fireEvent.click(screen.getByRole('button', { name: 'Stop' }));
      });
      await settle();
      expect(held.every((s) => s.released)).toBe(true);
    } finally {
      delete (navigator as { wakeLock?: unknown }).wakeLock;
    }
  });
});
