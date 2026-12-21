import { cva, type VariantProps } from 'class-variance-authority'
import { twMerge } from 'tailwind-merge'
const buttonVariants = cva(
  'btn inline-flex items-center justify-center gap-2 rounded-[10px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'primary',
        outline: 'outlineBtn',
        ghost: 'ghost',
        destructive: 'danger',
      },
    },
    defaultVariants: { variant: 'outline' },
  },
)
export function Button({
  variant,
  className,
  type = 'button',
  ...props
}: React.ComponentProps<'button'> & VariantProps<typeof buttonVariants>) {
  return (
    <button
      type={type}
      className={twMerge(buttonVariants({ variant }), className)}
      {...props}
    />
  )
}
