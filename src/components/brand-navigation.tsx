"use client";

// Keep this navigation identical in both PTTC apps. Each host supplies its
// router links, logo and session controls, so neither needs the other's SDK.
import { ChevronDown, Menu, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

const sections = [
  { label: "Home", path: "/" },
  { label: "Why we exist", path: "/why-we-exist" },
  {
    label: "Events",
    items: [
      ["Upcoming Events", "/events/upcoming"],
      ["Previous Events", "/events/previous"],
    ],
  },
  { label: "Courses", path: "/courses" },
  {
    label: "Resources",
    items: [
      ["Assessment", "/assessment"],
      ["Articles", "/articles"],
      ["FAQs", "/faqs"],
    ],
  },
  {
    label: "Contact",
    items: [
      ["Contact Us", "/contact"],
      ["Talk to a mentor", "/interaction"],
    ],
  },
  { label: "Partner with us", path: "/partner" },
] as const;

export function BrandNavigation({
  solid,
  active,
  logo,
  link,
  children,
}: {
  solid: boolean;
  active: string;
  logo: ReactNode;
  link: (path: string, label: string, styles: string, current: boolean) => ReactNode;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLButtonElement>(null);
  const hoverOpened = useRef(false);
  const trigger = useRef<HTMLButtonElement | null>(null);

  // Leave navigation to the browser. Show feedback only for slow handoffs
  // between the website and /learn, including clicks outside the header.
  useEffect(() => {
    const isLms = (path: string) => path === "/learn" || path.startsWith("/learn/");
    let timeout: number;
    const reset = () => {
      window.clearTimeout(timeout);
      document.documentElement.removeAttribute("data-pttc-loading");
    };
    const onClick = (event: MouseEvent) => {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey ||
        !(event.target instanceof Element)
      )
        return;
      const link = event.target.closest<HTMLAnchorElement>("a[href]");
      if (
        !link ||
        link.origin !== location.origin ||
        link.hasAttribute("download") ||
        (link.target && link.target !== "_self") ||
        isLms(link.pathname) === isLms(location.pathname)
      )
        return;
      reset();
      document.documentElement.setAttribute("data-pttc-loading", "");
      timeout = window.setTimeout(reset, 10000);
    };
    document.addEventListener("click", onClick);
    window.addEventListener("pagehide", reset);
    window.addEventListener("pageshow", reset);
    return () => {
      reset();
      document.removeEventListener("click", onClick);
      window.removeEventListener("pagehide", reset);
      window.removeEventListener("pageshow", reset);
    };
  }, []);

  function close() {
    hoverOpened.current = false;
    setOpen(false);
    setExpanded("");
  }

  useEffect(() => {
    if (!open && !expanded) return;
    const outside = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) close();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (expanded) {
        setExpanded("");
        trigger.current?.focus();
      } else {
        close();
        menu.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [expanded, open]);

  return (
    <div
      ref={root}
      onClick={(event) => {
        if ((event.target as Element).closest("a")) close();
      }}
      className="mx-auto flex h-[80px] max-w-7xl items-center justify-between gap-2 px-4 md:h-[104px] md:px-6"
    >
      {logo}
      <nav
        id="pttc-navigation"
        aria-label="Primary"
        className={`${open ? "flex" : "hidden"} absolute inset-x-0 top-full max-h-[calc(100dvh-8rem)] flex-col overflow-auto border-t border-border bg-background px-5 py-3 shadow-xl min-[1180px]:static min-[1180px]:flex min-[1180px]:max-h-none min-[1180px]:flex-row min-[1180px]:items-center min-[1180px]:gap-5 min-[1180px]:overflow-visible min-[1180px]:border-0 min-[1180px]:bg-transparent min-[1180px]:p-0 min-[1180px]:shadow-none xl:gap-7`}
      >
        {sections.map((section) => {
          const selected =
            "path" in section
              ? section.path === active
              : section.items.some(([, path]) => active === path);
          const cls = `flex w-full items-center justify-between gap-1 whitespace-nowrap rounded-lg px-3 py-3 text-[16px] font-medium text-primary/85 transition-colors hover:text-primary min-[1180px]:px-0 ${!solid ? "min-[1180px]:text-white/90 min-[1180px]:hover:text-white" : ""} ${selected ? "underline decoration-teal-deep decoration-2 underline-offset-8" : ""}`;
          if ("path" in section)
            return (
              <div key={section.label}>{link(section.path, section.label, cls, selected)}</div>
            );
          const shown = expanded === section.label;
          return (
            <div
              key={section.label}
              className="relative"
              onPointerEnter={(e) => {
                if (
                  e.pointerType === "mouse" &&
                  window.matchMedia("(min-width: 1180px) and (hover: hover)").matches
                ) {
                  hoverOpened.current = true;
                  trigger.current = e.currentTarget.querySelector("button");
                  setExpanded(section.label);
                }
              }}
              onPointerLeave={(e) => {
                if (e.pointerType === "mouse" && !open && shown) setExpanded("");
              }}
            >
              <button
                type="button"
                aria-expanded={shown}
                className={cls}
                onClick={(e) => {
                  trigger.current = e.currentTarget;
                  setExpanded(
                    shown && (!hoverOpened.current || e.detail === 0) ? "" : section.label,
                  );
                  hoverOpened.current = false;
                }}
              >
                {section.label}
                <ChevronDown
                  className={`size-3.5 transition-transform ${shown ? "rotate-180" : ""}`}
                />
              </button>
              {shown && (
                <div className="pl-3 min-[1180px]:absolute min-[1180px]:top-full min-[1180px]:left-1/2 min-[1180px]:z-50 min-[1180px]:w-max min-[1180px]:min-w-48 min-[1180px]:-translate-x-1/2 min-[1180px]:pl-0 min-[1180px]:pt-1">
                  <div className="rounded-2xl border border-border bg-card p-1.5 min-[1180px]:shadow-lg">
                    {section.items.map(([label, path]) => (
                      <div key={path}>
                        {link(
                          path,
                          label,
                          "block rounded-xl px-3 py-2.5 text-[16px] font-medium text-primary hover:bg-accent focus-visible:bg-accent",
                          active === path,
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </nav>
      <div className="flex min-w-0 items-center gap-1 sm:gap-4">
        {children}
        <button
          ref={menu}
          aria-expanded={open}
          aria-label={open ? "Close menu" : "Menu"}
          aria-controls="pttc-navigation"
          className={`rounded-full p-2 min-[1180px]:hidden ${solid ? "text-primary" : "text-white"}`}
          type="button"
          onClick={(event) => {
            if (open) return close();
            setOpen(true);
            setExpanded("");
            if (event.detail === 0) {
              requestAnimationFrame(() =>
                root.current?.querySelector<HTMLElement>("nav a")?.focus(),
              );
            }
          }}
        >
          {open ? <X /> : <Menu />}
        </button>
      </div>
    </div>
  );
}
