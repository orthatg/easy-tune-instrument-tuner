import { barHeights, barTones } from '../barMeter';

export function BarMeter({ barsPerSide, activeBar }: { barsPerSide: number; activeBar: number | null }) {
  const tones = barTones(barsPerSide, activeBar);
  return (
    <div className="bars">
      {barHeights(barsPerSide).map((height, i) => {
        const side = i < barsPerSide ? 'flat' : i > barsPerSide ? 'sharp' : 'center';
        const tone = tones[i] === 'off' ? '' : tones[i];
        return <div key={i} className={`bar ${side} ${tone}`} style={{ height: `${height}%` }} />;
      })}
    </div>
  );
}
