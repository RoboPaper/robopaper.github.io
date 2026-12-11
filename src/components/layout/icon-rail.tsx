import {
  BookOpen,
  LayoutDashboard,
  LibraryBig,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
} from "lucide-react";
import type { WorkspacePage } from "./application-shell";
import { useSidebar } from "../ui/sidebar";
import { Tooltip, TooltipContent, TooltipTrigger } from "../ui/tooltip";
export function IconRail({
  page,
  readerLink,
  onLibrary,
}: {
  page: WorkspacePage;
  readerLink: string;
  onLibrary: () => void;
}) {
  const { isMobile, open, toggleSidebar } = useSidebar();
  if (isMobile) return null;
  const items = [
    { id: "overview", label: "Overview", href: "#/", Icon: LayoutDashboard },
    { id: "library", label: "Library", href: "#/library", Icon: LibraryBig },
    { id: "reader", label: "Reader", href: readerLink, Icon: BookOpen },
    { id: "settings", label: "Settings", href: "#/settings", Icon: Settings },
  ];
  return (
    <nav className="icon-rail" aria-label="Workspace shortcuts">
      <a
        href="#/"
        aria-label="RoboPaper"
        className="rail-brand"
        onClick={onLibrary}
      >
        <img
          src="/robopaper-icon.svg"
          width={32}
          height={32}
          alt=""
          draggable={false}
          className="dark:hidden"
        />
        <img
          src="/robopaper-icon-dark.svg"
          width={32}
          height={32}
          alt=""
          draggable={false}
          className="hidden dark:block"
        />
      </a>
      <div className="rail-links">
        {items.map(({ id, label, href, Icon }) => (
          <Tooltip key={id}>
            <TooltipTrigger asChild>
              <a
                href={href}
                aria-label={`Go to ${label}`}
                aria-current={page === id ? "page" : undefined}
                className="rail-link"
                onClick={
                  id === "overview" || id === "library" ? onLibrary : undefined
                }
              >
                <Icon />
              </a>
            </TooltipTrigger>
            <TooltipContent side="right">{label}</TooltipContent>
          </Tooltip>
        ))}
      </div>
      <Tooltip>
        <TooltipTrigger asChild>
          <button
            type="button"
            className="rail-toggle"
            onClick={toggleSidebar}
            aria-expanded={open}
            aria-controls="navigation-panel"
            aria-label={open ? "Collapse navigation" : "Expand navigation"}
          >
            {open ? <PanelLeftClose /> : <PanelLeftOpen />}
          </button>
        </TooltipTrigger>
        <TooltipContent side="right">
          {open ? "Collapse navigation" : "Expand navigation"}
        </TooltipContent>
      </Tooltip>
    </nav>
  );
}
