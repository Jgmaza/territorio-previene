import { cn } from "cn"

function Skeleton({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("shimmer bg-canvas-warm", className)}
      {...props}
    />
  )
}

export { Skeleton }
