import { cn } from '@/lib/utils';
import { Platform, TextInput } from 'react-native';
import { useTranslation } from 'react-i18next';

function Input({ className, ...props }: React.ComponentProps<typeof TextInput> & React.RefAttributes<TextInput>) {
  const { t } = useTranslation();
  return (
    <TextInput
      className={cn(
        'dark:bg-input/30 border-input bg-background text-foreground dark:text-slate-100 flex h-10 w-full min-w-0 flex-row items-center rounded-xl border px-3 py-1 text-sm leading-5 shadow-sm shadow-black/5 sm:h-9',
        props.editable === false &&
        cn(
          'opacity-50',
          Platform.select({ web: 'disabled:pointer-events-none disabled:cursor-not-allowed' })
        ),
        Platform.select({
          web: cn(
            'placeholder:text-muted-foreground selection:bg-primary selection:text-primary-foreground outline-none transition-[color,box-shadow] md:text-sm',
            'focus-visible:border-ring focus-visible:ring-ring/50 focus-visible:ring-[3px]',
            'aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40 aria-invalid:border-destructive'
          ),
          native: 'placeholder:text-muted-foreground',
        }),
        className
      )}
      {...props}
      placeholder={props.placeholder ? t(props.placeholder) : undefined}
    />
  );
}

export { Input };
