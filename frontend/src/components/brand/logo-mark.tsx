import { cn } from '@/lib/utils';
import Image from 'next/image';

interface LogoMarkProps {
  size?: number;
  className?: string;
}

export function LogoMark({ size = 48, className }: LogoMarkProps) {
  return (
    <Image
      src="/assets/kartela-logo.png"
      alt=""
      width={size}
      height={size}
      priority={size >= 96}
      className={cn('flex-shrink-0 object-contain', className)}
      aria-hidden="true"
    />
  );
}
