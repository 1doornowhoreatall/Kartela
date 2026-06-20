import { cn } from '@/lib/utils';
import { LogoMark } from '@/components/brand/logo-mark';

interface LogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  className?: string;
  glow?: boolean;
}

const SIZES = {
  sm: { img: 38, text: 'text-sm' },
  md: { img: 54, text: 'text-base' },
  lg: { img: 88, text: 'text-xl' },
  xl: { img: 132, text: 'text-2xl' },
};

export function Logo({ size = 'md', showText = false, className, glow = false }: LogoProps) {
  const s = SIZES[size];

  return (
    <div className={cn('flex items-center gap-3', className)}>
      <div
        className={cn(
          'relative flex-shrink-0 rounded-full',
          glow && 'animate-kartela-glow',
        )}
      >
        <LogoMark size={s.img} />
      </div>
      {showText && (
        <div className="flex flex-col leading-none">
          <span
            className={cn('font-bold text-foreground uppercase', s.text)}
            style={{ fontFamily: 'var(--font-heading)' }}
          >
            Kartela
          </span>
          <span className="text-[10px] text-primary font-medium uppercase mt-0.5">
            EMR
          </span>
        </div>
      )}
    </div>
  );
}
