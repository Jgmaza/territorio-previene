import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "cn"
import { Slot } from "radix-ui"

// Botones del theme MediAgent: esquinas vivas, CTA lime con texto verde profundo, sin sombras.
const buttonVariants = cva(
  "inline-flex shrink-0 items-center justify-center gap-2 text-sm font-semibold whitespace-nowrap transition-colors outline-none select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:pointer-events-none disabled:opacity-50 aria-invalid:border-destructive [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground hover:bg-primary-neutral active:bg-primary-active",
        ink: "bg-ink text-white hover:bg-ink/85",
        destructive: "bg-negative text-white hover:bg-negative-deep",
        outline: "border border-hairline-strong bg-canvas text-ink hover:border-ink hover:bg-canvas-soft",
        secondary: "bg-canvas-soft text-ink hover:bg-canvas-warm",
        ghost: "text-body hover:bg-canvas-soft hover:text-ink",
        link: "h-auto px-0 text-ink-deep underline decoration-hairline-strong underline-offset-4 hover:decoration-ink-deep",
      },
      size: {
        default: "h-10 px-4 has-[>.material-symbols-rounded]:pl-3",
        xs: "h-7 gap-1 px-2 text-xs",
        sm: "h-8 gap-1.5 px-3 text-xs has-[>.material-symbols-rounded]:pl-2",
        lg: "h-12 px-6 text-[15px] has-[>.material-symbols-rounded]:pl-5",
        icon: "size-10",
        "icon-sm": "size-8",
        "icon-lg": "size-11",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      data-size={size}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
