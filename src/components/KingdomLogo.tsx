import React from 'react';

interface KingdomLogoProps {
  customLogoUrl?: string | null;
  className?: string;
  isBlinking?: boolean;
  isTimeUp?: boolean;
  onClick?: () => void;
}

export const KingdomLogo: React.FC<KingdomLogoProps> = ({
  customLogoUrl,
  className = '',
  isBlinking = false,
  isTimeUp = false,
  onClick,
}) => {
  if (customLogoUrl) {
    return (
      <div 
        onClick={onClick}
        className={`flex flex-col items-start gap-0.5 transition-transform duration-200 select-none ${onClick ? 'cursor-pointer hover:opacity-90 active:scale-95' : ''} ${className}`}
      >
        <img
          src={customLogoUrl}
          alt="Kingdom Kreativez Krafts Logo"
          className="h-10 sm:h-12 md:h-14 max-w-[200px] object-contain drop-shadow-md rounded"
        />
        <span
          className={`text-[9px] sm:text-[10px] font-semibold tracking-wider uppercase ${
            isTimeUp ? 'text-white/80' : 'text-zinc-400'
          }`}
        >
          Sound and Media Productions
        </span>
        <a
          href="tel:0791276880"
          onClick={(e) => e.stopPropagation()}
          className={`text-[10px] sm:text-xs font-mono font-bold tracking-wider ${
            isTimeUp ? 'text-white' : 'text-amber-400 hover:text-amber-300'
          }`}
        >
          0791276880
        </a>
      </div>
    );
  }

  // Bespoke Vector Logo for "Kingdom Kreativez Krafts"
  // Features regal crown emblem, star nexus, "Sound and Media Productions", and phone number 0791276880
  return (
    <div
      onClick={onClick}
      className={`group flex items-center gap-2.5 sm:gap-3.5 transition-all duration-200 select-none ${
        onClick ? 'cursor-pointer hover:scale-[1.02] active:scale-95' : ''
      } ${className}`}
      title="Kingdom Kreativez Krafts · Sound and Media Productions · 0791276880"
    >
      {/* Crown & Kraft Emblem Icon Badge */}
      <div
        className={`relative flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 md:w-12 md:h-12 rounded-xl transition-all duration-300 shadow-lg shrink-0 ${
          isTimeUp
            ? 'bg-white text-red-600 shadow-white/20'
            : isBlinking
            ? 'bg-amber-400 text-black shadow-amber-400/30 ring-2 ring-white/50'
            : 'bg-gradient-to-br from-amber-400 via-amber-500 to-red-600 text-zinc-950 shadow-amber-500/25 ring-1 ring-white/20'
        }`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          className="w-5 h-5 sm:w-6 sm:h-6 md:w-7 md:h-7 stroke-[2.2] stroke-current"
        >
          {/* Crown and creative points */}
          <path
            d="M3 17L4.5 7L9 11.5L12 5L15 11.5L19.5 7L21 17H3Z"
            fill="currentColor"
            fillOpacity={isTimeUp ? "0.15" : "0.25"}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="12" cy="13.5" r="1.5" fill="currentColor" />
          <path d="M4 19H20" strokeLinecap="round" strokeWidth="2.5" />
        </svg>

        <span className="absolute -inset-0.5 rounded-xl bg-amber-400/20 blur-[6px] -z-10 group-hover:bg-amber-400/40 transition-opacity" />
      </div>

      {/* Typography Lockup: Kingdom Kreativez Krafts + Sound and Media Productions + Phone */}
      <div className="flex flex-col text-left leading-tight tracking-tight">
        <div className="flex items-center gap-1 sm:gap-1.5 whitespace-nowrap">
          <span
            className={`font-black text-xs sm:text-base md:text-lg tracking-wider uppercase font-sans ${
              isTimeUp ? 'text-white' : 'text-white'
            }`}
          >
            Kingdom
          </span>
          <span
            className={`font-black text-xs sm:text-base md:text-lg tracking-wider uppercase ${
              isTimeUp
                ? 'text-amber-200'
                : 'bg-gradient-to-r from-amber-300 via-amber-400 to-orange-400 bg-clip-text text-transparent'
            }`}
          >
            Kreativez
          </span>
          <span
            className={`font-black text-xs sm:text-base md:text-lg tracking-wider uppercase font-sans ${
              isTimeUp ? 'text-white' : 'text-amber-100'
            }`}
          >
            Krafts
          </span>
        </div>

        {/* Subtitle: Sound and Media Productions */}
        <span
          className={`text-[8.5px] sm:text-[10px] md:text-[11px] font-semibold tracking-[0.14em] uppercase mt-0.5 whitespace-nowrap transition-colors ${
            isTimeUp ? 'text-white/80' : 'text-zinc-400 group-hover:text-amber-200/90'
          }`}
        >
          Sound and Media Productions
        </span>

        {/* User Phone Number with sleek phone icon */}
        <a
          href="tel:0791276880"
          onClick={(e) => e.stopPropagation()}
          className={`inline-flex items-center gap-1 text-[10px] sm:text-[11px] md:text-xs font-bold font-mono tracking-wider mt-0.5 transition-colors ${
            isTimeUp
              ? 'text-white/95 hover:text-white underline'
              : 'text-amber-300 group-hover:text-amber-200 hover:text-amber-100 hover:underline'
          }`}
          title="Call 0791276880"
        >
          <svg className="w-2.5 h-2.5 fill-current opacity-80" viewBox="0 0 24 24">
            <path d="M6.62 10.79a15.053 15.053 0 006.59 6.59l2.2-2.2a1 1 0 011.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 011 1V20a1 1 0 01-1 1A17 17 0 013 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.45.57 3.57a1 1 0 01-.25 1.02l-2.2 2.2z" />
          </svg>
          <span>0791276880</span>
        </a>
      </div>
    </div>
  );
};
