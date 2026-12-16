import { cn } from '@/libs/utils';

const STARS = Array.from({ length: 28 }, (_, i) => ({
  left: (i * 37) % 100,
  top: (i * 53) % 100,
  delay: (i % 7) * 0.6,
}));

/** The night itself: deep violet, two drifting glows and a field of twinkling stars. */
export function NightBackdrop({ on }: { on: boolean }) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none fixed inset-0 overflow-hidden transition-opacity duration-700',
        'bg-[linear-gradient(180deg,#2a1659,#150d33_55%,#0e0a22)]',
        on ? 'opacity-100' : 'opacity-0',
      )}
    >
      <span className="focus-aurora absolute -left-40 -top-20 h-[420px] w-[420px] bg-[radial-gradient(circle,#7b3fe48c,transparent_70%)]" />
      <span className="focus-aurora absolute -right-[200px] top-[300px] h-[420px] w-[420px] bg-[radial-gradient(circle,#d9a93a8c,transparent_70%)]" />
      {STARS.map((star, i) => (
        <span
          key={i}
          className="focus-star absolute h-0.5 w-0.5 rounded-full bg-white"
          style={{ left: `${star.left}%`, top: `${star.top}%`, animationDelay: `${star.delay}s` }}
        />
      ))}
    </div>
  );
}
