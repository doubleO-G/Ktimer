import React, { useEffect, useState } from 'react';
import { getEastAfricaTime, EastAfricaTimeInfo } from '../utils/time';

interface EastAfricanClockProps {
  format24h?: boolean;
  onToggleFormat?: () => void;
  isBlinking?: boolean;
  isTimeUp?: boolean;
  className?: string;
}

export const EastAfricanClock: React.FC<EastAfricanClockProps> = ({
  format24h = false,
  onToggleFormat,
  isBlinking = false,
  isTimeUp = false,
  className = '',
}) => {
  const [eatTime, setEatTime] = useState<EastAfricaTimeInfo>(() => getEastAfricaTime(format24h));

  useEffect(() => {
    const updateTime = () => {
      setEatTime(getEastAfricaTime(format24h));
    };

    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, [format24h]);

  return (
    <div
      onClick={onToggleFormat}
      title="East Africa Time (EAT · UTC+3) · Click to toggle 12h/24h"
      className={`group inline-flex items-center gap-1.5 select-none transition-all duration-200 cursor-pointer px-2 py-1 rounded-md ${
        isTimeUp
          ? 'text-white/80 hover:text-white bg-black/20'
          : isBlinking
          ? 'text-current hover:opacity-100'
          : 'text-zinc-400 hover:text-zinc-200 bg-zinc-950/40 border border-zinc-800/40'
      } ${className}`}
    >
      <span className="text-[10px] sm:text-xs font-bold tracking-wider uppercase opacity-75">
        EAT
      </span>
      <span className="font-mono-numbers text-xs sm:text-sm font-semibold tabular-nums text-white">
        {eatTime.timeFormatted}
      </span>
    </div>
  );
};
