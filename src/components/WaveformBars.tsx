import React from 'react';

interface WaveformBarsProps {
  peaks: number[];
  progress: number; // 0 to 1
  onSeek: (ratio: number) => void;
  disabled?: boolean;
}

export const WaveformBars: React.FC<WaveformBarsProps> = ({
  peaks,
  progress,
  onSeek,
  disabled = false,
}) => {
  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (disabled) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    onSeek(ratio);
  };

  return (
    <div
      role="slider"
      tabIndex={disabled ? -1 : 0}
      aria-label="Progres audio adegan"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress * 100)}
      onClick={handleClick}
      onKeyDown={(e) => {
        if (disabled) return;
        if (e.key === 'ArrowRight') {
          e.preventDefault();
          onSeek(Math.min(1, progress + 0.1));
        } else if (e.key === 'ArrowLeft') {
          e.preventDefault();
          onSeek(Math.max(0, progress - 0.1));
        }
      }}
      className={`group flex h-10 w-full items-center gap-[3px] select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] rounded ${
        disabled ? 'cursor-default opacity-50' : 'cursor-pointer'
      }`}
    >
      {peaks.map((peak, index) => {
        const barRatio = (index + 0.5) / peaks.length;
        const isPlayed = barRatio <= progress;
        const heightPercent = Math.round(Math.max(14, Math.min(100, peak * 100)));

        return (
          <div
            key={index}
            className="flex-1 h-full flex items-center justify-center"
          >
            <div
              style={{ height: `${heightPercent}%` }}
              className={`w-full rounded-[1.5px] transition-colors duration-150 ${
                isPlayed
                  ? 'bg-[#DC2626]'
                  : 'bg-zinc-200 group-hover:bg-zinc-300'
              }`}
            />
          </div>
        );
      })}
    </div>
  );
};
