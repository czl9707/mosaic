import * as React from "react"
import { ChevronDown } from "lucide-react"

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import { cn } from "@/lib/utils"

// Accordion section over the shadcn collapsible. A hairline rule closes each
// section: one rule at the end when collapsed, one below the content when
// expanded — never a middle rule under the trigger. The rule that opens the
// stack comes from whatever sits above (pane title, page header).
export function Accordion({
  title,
  defaultOpen,
  open,
  onOpenChange,
  className,
  children,
}: {
  title: React.ReactNode
  defaultOpen?: boolean
  open?: boolean
  onOpenChange?: (open: boolean) => void
  className?: string
  children: React.ReactNode
}) {
  return (
    <Collapsible
      open={open}
      defaultOpen={defaultOpen}
      onOpenChange={onOpenChange}
      className={cn("border-b", className)}
    >
      <CollapsibleTrigger className="group flex h-[var(--row-h)] w-full shrink-0 items-center justify-between pl-4 pr-2 text-[11px] font-medium uppercase tracking-widest text-muted-foreground hover:bg-accent">
        {title}
        <ChevronDown className="size-3.5 transition-transform group-data-[state=closed]:-rotate-90" />
      </CollapsibleTrigger>
      <CollapsibleContent>{children}</CollapsibleContent>
    </Collapsible>
  )
}
