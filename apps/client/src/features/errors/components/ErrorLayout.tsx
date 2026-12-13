import { ArrowLeft } from '@gravity-ui/icons';
import { Chip, buttonVariants } from '@heroui/react';
import type { ComponentType, SVGProps } from 'react';
import { Link as RouterLink } from 'react-router-dom';
import { Brand } from '@/shared/branding/Brand';
import { ThemeToggle } from '@/theme/ThemeToggle';

interface ErrorLayoutProps {
  code: '403' | '404';
  title: string;
  description: string;
  actionLabel: string;
  actionTo: string;
  icon: ComponentType<SVGProps<SVGSVGElement>>;
  tone: 'accent' | 'danger';
}

const iconToneClasses: Record<ErrorLayoutProps['tone'], string> = {
  accent: 'bg-accent-soft text-accent-soft-foreground',
  danger: 'bg-danger-soft text-danger-soft-foreground',
};

export function ErrorLayout({
  code,
  title,
  description,
  actionLabel,
  actionTo,
  icon: Icon,
  tone,
}: ErrorLayoutProps) {
  return (
    <div className='flex min-h-svh flex-col bg-background px-6 py-8 sm:px-12'>
      <header className='flex items-center justify-between'>
        <Brand />
        <ThemeToggle />
      </header>

      <main className='mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center py-12 text-center'>
        <span
          aria-hidden
          className={`flex size-14 items-center justify-center rounded-2xl ${iconToneClasses[tone]}`}
        >
          <Icon className='size-7' />
        </span>

        <Chip className='mt-6' color={tone} size='sm' variant='soft'>
          <Chip.Label className='tabular font-semibold'>Erreur {code}</Chip.Label>
        </Chip>

        <h1 className='mt-4 text-3xl font-semibold tracking-tight text-foreground'>
          {title}
        </h1>
        <p className='mt-3 text-sm text-muted'>{description}</p>

        <RouterLink
          className={buttonVariants({ className: 'mt-8', size: 'lg' })}
          to={actionTo}
        >
          <ArrowLeft aria-hidden className='size-4' />
          {actionLabel}
        </RouterLink>
      </main>

      <footer className='text-center text-xs text-muted'>
        © 2026 Time Manager
      </footer>
    </div>
  );
}
