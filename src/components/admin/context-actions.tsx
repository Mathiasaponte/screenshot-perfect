import type { ReactElement } from "react";
import { MoreHorizontal, type LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  ContextMenu,
  ContextMenuTrigger,
  ContextMenuContent,
  ContextMenuItem,
} from "@/components/ui/context-menu";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
export type RecordAction = {
  label: string;
  icon: LucideIcon;
  run: () => void;
  destructive?: boolean;
};
export function ContextActions({
  actions,
  children,
}: {
  actions: RecordAction[];
  children: ReactElement;
}) {
  return (
    <ContextMenu>
      <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
      <ContextMenuContent collisionPadding={12}>
        {actions.map((a) => (
          <ContextMenuItem
            key={a.label}
            onSelect={a.run}
            className={`gap-2 ${a.destructive ? "text-destructive" : ""}`}
          >
            <a.icon size={15} />
            {a.label}
          </ContextMenuItem>
        ))}
      </ContextMenuContent>
    </ContextMenu>
  );
}
export function RecordActions({
  actions,
  label = "Acciones del registro",
}: {
  actions: RecordAction[];
  label?: string;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" aria-label={label} title={label}>
          <MoreHorizontal />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" collisionPadding={12}>
        {actions.map((a) => (
          <DropdownMenuItem
            key={a.label}
            onSelect={a.run}
            className={a.destructive ? "text-destructive" : ""}
          >
            <a.icon />
            {a.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
