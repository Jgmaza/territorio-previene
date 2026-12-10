"use client"

import * as React from "react"
import { cn } from "cn"
import { Select as SelectPrimitive } from "radix-ui"
import { Icon } from "@/components/Icon"

/**
 * Select del tema (esquinas vivas, hairlines, CTA negro). La lista abierta muestra `filas` opciones
 * (4 por defecto) y el resto se recorre con scroll: ver `.sel-contenido` y `.sel-lista` en globals.css.
 */
function Select(props: React.ComponentProps<typeof SelectPrimitive.Root>) {
  return <SelectPrimitive.Root data-slot="select" {...props} />
}

function SelectValue(props: React.ComponentProps<typeof SelectPrimitive.Value>) {
  return <SelectPrimitive.Value data-slot="select-value" {...props} />
}

function SelectTrigger({
  className,
  children,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Trigger>) {
  return (
    <SelectPrimitive.Trigger
      data-slot="select-trigger"
      className={cn(
        "group flex h-12 w-full items-center justify-between gap-2 border border-input bg-canvas pr-3 pl-3 text-left text-[15px] text-ink transition-colors outline-none hover:border-hairline-strong focus-visible:border-ink focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive data-[placeholder]:text-mute data-[state=open]:border-ink [&>span]:truncate",
        className
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon className="shrink-0 text-mute transition-transform duration-200 group-data-[state=open]:rotate-180 group-data-[state=open]:text-ink motion-reduce:transition-none">
        <Icon name="expand_more" size={20} className="block" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  )
}

function SelectContent({
  className,
  children,
  filas = 4,
  style,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Content> & { filas?: number }) {
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        data-slot="select-content"
        position="popper"
        sideOffset={6}
        className={cn(
          "sel-contenido relative z-50 w-(--radix-select-trigger-width) overflow-hidden border border-ink bg-canvas text-ink shadow-[0_18px_40px_-18px_rgba(10,10,10,0.35)] data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[side=bottom]:slide-in-from-top-1 data-[side=top]:slide-in-from-bottom-1 motion-reduce:animate-none",
          className
        )}
        style={{ "--sel-filas": filas, ...style } as React.CSSProperties}
        {...props}
      >
        <SelectPrimitive.Viewport className="sel-lista p-1">{children}</SelectPrimitive.Viewport>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  )
}

function SelectItem({
  className,
  children,
  detalle,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Item> & { detalle?: React.ReactNode }) {
  return (
    <SelectPrimitive.Item
      data-slot="select-item"
      className={cn(
        "relative flex h-10 w-full cursor-pointer items-center gap-3 pr-9 pl-3 text-[15px] text-body outline-none select-none data-[disabled]:pointer-events-none data-[disabled]:opacity-50 data-[highlighted]:bg-canvas-warm data-[highlighted]:text-ink data-[highlighted]:shadow-[inset_2px_0_0_var(--color-ink)] data-[state=checked]:font-medium data-[state=checked]:text-ink",
        className
      )}
      {...props}
    >
      <span className="min-w-0 flex-1 truncate">
        <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
      </span>
      {detalle ? <span className="shrink-0 text-xs font-normal text-mute">{detalle}</span> : null}
      <SelectPrimitive.ItemIndicator className="absolute right-3 flex items-center text-ink">
        <Icon name="check" size={18} className="block" />
      </SelectPrimitive.ItemIndicator>
    </SelectPrimitive.Item>
  )
}

export { Select, SelectContent, SelectItem, SelectTrigger, SelectValue }
