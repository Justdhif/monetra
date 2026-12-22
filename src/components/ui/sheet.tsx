"use client"

import * as React from "react"
import { Dialog as SheetPrimitive } from "@base-ui/react/dialog"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import { XIcon } from "lucide-react"

function Sheet({ ...props }: SheetPrimitive.Root.Props) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />
}

function SheetTrigger({ ...props }: SheetPrimitive.Trigger.Props) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />
}

function SheetClose({ ...props }: SheetPrimitive.Close.Props) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />
}

function SheetPortal({ ...props }: SheetPrimitive.Portal.Props) {
  return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />
}

function SheetOverlay({ className, ...props }: SheetPrimitive.Backdrop.Props) {
  return (
    <SheetPrimitive.Backdrop
      data-slot="sheet-overlay"
      className={cn(
        "fixed inset-0 z-50 bg-black/25 transition-opacity duration-150 data-ending-style:opacity-0 data-starting-style:opacity-0 supports-backdrop-filter:backdrop-blur-xs",
        className
      )}
      {...props}
    />
  )
}

function SheetContent({
  className,
  children,
  side = "right",
  showCloseButton = true,
  ...props
}: SheetPrimitive.Popup.Props & {
  side?: "top" | "right" | "bottom" | "left"
  showCloseButton?: boolean
}) {
  const isBottom = side === "bottom"
  const closeTriggerRef = React.useRef<HTMLButtonElement>(null)
  const popupRef = React.useRef<HTMLDivElement>(null)
  const dragStateRef = React.useRef<{
    pointerId: number
    startY: number
    startHeight: number
    wasFullScreen: boolean
  } | null>(null)

  const [dragHeight, setDragHeight] = React.useState<number | null>(null)
  const [isDragging, setIsDragging] = React.useState(false)
  const [isFullScreen, setIsFullScreen] = React.useState(false)
  const [isDraggedToTop, setIsDraggedToTop] = React.useState(false)

  function handlePointerDown(event: React.PointerEvent<HTMLDivElement>) {
    if (!isBottom || event.button !== 0) return
    const popup = popupRef.current
    if (!popup) return

    event.currentTarget.setPointerCapture(event.pointerId)
    const startHeight = popup.getBoundingClientRect().height
    dragStateRef.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startHeight,
      wasFullScreen: isFullScreen,
    }
    setIsDragging(true)
    setDragHeight(startHeight)
    setIsDraggedToTop(startHeight >= window.innerHeight - 6)
  }

  function handlePointerMove(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragStateRef.current
    if (!drag || drag.pointerId !== event.pointerId) return

    const deltaY = drag.startY - event.clientY
    const viewportHeight = window.innerHeight
    const nextHeight = Math.max(
      140,
      Math.min(viewportHeight, drag.startHeight + deltaY)
    )
    setDragHeight(nextHeight)
    setIsDraggedToTop(nextHeight >= viewportHeight - 6)
  }

  function handlePointerEnd(event: React.PointerEvent<HTMLDivElement>) {
    const drag = dragStateRef.current
    if (!drag || drag.pointerId !== event.pointerId) return

    const viewportHeight = window.innerHeight
    const deltaY = drag.startY - event.clientY
    const finalHeight = dragHeight ?? drag.startHeight

    dragStateRef.current = null
    setIsDragging(false)
    setDragHeight(null)
    setIsDraggedToTop(false)

    if (drag.wasFullScreen) {
      if (deltaY < -180 || finalHeight < viewportHeight * 0.45) {
        setIsFullScreen(false)
        closeTriggerRef.current?.click()
        return
      }
      if (deltaY < -60 || finalHeight < viewportHeight * 0.85) {
        setIsFullScreen(false)
        return
      }
      setIsFullScreen(true)
      return
    }

    if (deltaY < -90 || finalHeight < viewportHeight * 0.45) {
      setIsFullScreen(false)
      closeTriggerRef.current?.click()
      return
    }

    if (deltaY > 70 || finalHeight >= viewportHeight * 0.88) {
      setIsFullScreen(true)
      return
    }

    setIsFullScreen(false)
  }

  const effectiveFullScreen =
    isBottom && (isFullScreen || (isDragging && isDraggedToTop))

  const bottomStyle = isBottom
    ? {
        height:
          dragHeight !== null
            ? `${dragHeight}px`
            : isFullScreen
              ? "100dvh"
              : "min(82dvh, 680px)",
      }
    : undefined

  return (
    <SheetPortal>
      <SheetOverlay />
      <SheetPrimitive.Popup
        ref={popupRef}
        data-slot="sheet-content"
        data-side={side}
        data-fullscreen={effectiveFullScreen ? "true" : "false"}
        style={bottomStyle}
        className={cn(
          "fixed z-50 flex min-h-0 flex-col gap-4 overflow-hidden bg-popover bg-clip-padding text-sm text-popover-foreground shadow-lg outline-none data-ending-style:opacity-0 data-starting-style:opacity-0 data-[side=bottom]:inset-x-0 data-[side=bottom]:bottom-0 data-[side=bottom]:data-ending-style:translate-y-[2.5rem] data-[side=bottom]:data-starting-style:translate-y-[2.5rem] data-[side=left]:inset-y-0 data-[side=left]:left-0 data-[side=left]:h-full data-[side=left]:w-3/4 data-[side=left]:border-r data-[side=left]:data-ending-style:translate-x-[-2.5rem] data-[side=left]:data-starting-style:translate-x-[-2.5rem] data-[side=right]:inset-y-0 data-[side=right]:right-0 data-[side=right]:h-full data-[side=right]:w-3/4 data-[side=right]:border-l data-[side=right]:data-ending-style:translate-x-[2.5rem] data-[side=right]:data-starting-style:translate-x-[2.5rem] data-[side=top]:inset-x-0 data-[side=top]:top-0 data-[side=top]:h-auto data-[side=top]:border-b data-[side=top]:data-ending-style:translate-y-[-2.5rem] data-[side=top]:data-starting-style:translate-y-[-2.5rem] data-[side=left]:sm:max-w-sm data-[side=right]:sm:max-w-sm",
          isDragging ? "transition-none" : "transition-all duration-200 ease-out",
          isBottom &&
            (effectiveFullScreen
              ? "rounded-none border-t-0"
              : "rounded-t-2xl border-t border-border"),
          className
        )}
        {...props}
      >
        {isBottom ? (
          <div
            aria-label="Drag to resize or dismiss"
            className="flex shrink-0 cursor-grab touch-none items-center justify-center pt-3 pb-1 active:cursor-grabbing"
            onPointerCancel={handlePointerEnd}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerEnd}
          >
            <span className="h-1.5 w-11 rounded-full bg-muted-foreground/30" />
          </div>
        ) : null}

        {children}

        <SheetPrimitive.Close
          aria-hidden="true"
          className="sr-only"
          ref={closeTriggerRef}
          tabIndex={-1}
        />

        {showCloseButton && (
          <SheetPrimitive.Close
            data-slot="sheet-close"
            render={
              <Button
                variant="ghost"
                className="absolute top-3 right-3"
                size="icon-sm"
              />
            }
          >
            <XIcon />
            <span className="sr-only">Close</span>
          </SheetPrimitive.Close>
        )}
      </SheetPrimitive.Popup>
    </SheetPortal>
  )
}

function SheetHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-header"
      className={cn("flex flex-col gap-0.5 px-5 pb-2 pt-1", className)}
      {...props}
    />
  )
}

function SheetFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="sheet-footer"
      className={cn("mt-auto flex w-full shrink-0 flex-col gap-2 p-4", className)}
      {...props}
    />
  )
}

function SheetTitle({ className, ...props }: SheetPrimitive.Title.Props) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn("text-base font-semibold text-foreground", className)}
      {...props}
    />
  )
}

function SheetDescription({
  className,
  ...props
}: SheetPrimitive.Description.Props) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
}

export {
  Sheet,
  SheetTrigger,
  SheetClose,
  SheetContent,
  SheetHeader,
  SheetFooter,
  SheetTitle,
  SheetDescription,
}
