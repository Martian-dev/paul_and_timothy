import { Link, useLocation } from "@tanstack/react-router";
import { Show } from "@clerk/tanstack-react-start";
import { useEffect, useState } from "react";
import { ArrowRight, UserRound } from "lucide-react";
import logoColored from "@/assets/logo_colored_text.webp";
import logoWhite from "@/assets/logo_white_text.webp";
import { AuthRuntimeBoundary } from "@/components/AuthRuntimeBoundary";
import { BrandNavigation } from "@/components/brand-navigation";
import { currentPath } from "@/lib/auth-redirect";
import { learningEnabled, myCourses } from "@/lib/learning";

export function SiteNav({ alwaysSolid = false }: { alwaysSolid?: boolean }) {
  const location = useLocation();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 30);
    update();
    window.addEventListener("scroll", update);
    return () => window.removeEventListener("scroll", update);
  }, []);

  const solid = alwaysSolid || scrolled;
  const isAuth = /^\/(login|signup|sign-in|sign-up)(\/|$)/.test(location.pathname);
  const redirect = isAuth ? undefined : currentPath(location);
  const action = `inline-flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-2.5 text-[13px] font-semibold transition hover:-translate-y-0.5 sm:px-5 sm:text-[16px] ${solid ? "bg-primary text-primary-foreground" : "bg-white text-primary"}`;
  const start = (
    <Link to="/assessment" className={action}>
      Start Here <ArrowRight className="hidden size-4 sm:block" />
    </Link>
  );

  return (
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-colors duration-300 ${solid ? "border-b border-border/40 bg-background shadow-sm" : "bg-transparent"}`}
    >
      <BrandNavigation
        key={location.pathname}
        solid={solid}
        active={location.pathname.startsWith("/courses") ? "/courses" : location.pathname}
        logo={
          <Link to="/" onClick={() => window.scrollTo(0, 0)} className="min-w-0">
            <img
              src={solid ? logoColored : logoWhite}
              alt="Paul & Timothy Training Centre"
              width={1774}
              height={887}
              fetchPriority="high"
              className="h-auto w-24 sm:w-32 md:w-36"
            />
          </Link>
        }
        link={(to, label, styles, current) => (
          <Link to={to} aria-current={current ? "page" : undefined} className={styles}>
            {label}
          </Link>
        )}
      >
        <AuthRuntimeBoundary boundary="site_nav_auth_controls" fallback={start}>
          <Show when="signed-out" treatPendingAsSignedOut={false}>
            <Link
              to="/sign-in/$"
              params={{ _splat: "" }}
              search={{ course: undefined, redirect }}
              className={`whitespace-nowrap px-1 text-[14px] font-medium sm:text-[16px] ${solid ? "text-primary" : "text-white"}`}
            >
              Sign in
            </Link>
            {start}
          </Show>
          <Show when="signed-in" treatPendingAsSignedOut={false}>
            <Link
              to="/account"
              aria-label="Account"
              className={`p-1 text-[16px] font-medium ${solid ? "text-primary" : "text-white"}`}
            >
              <UserRound className="size-5 sm:hidden" />
              <span className="hidden sm:inline">Account</span>
            </Link>
            {learningEnabled ? (
              <a href={myCourses} className={action}>
                My Courses <ArrowRight className="hidden size-4 sm:block" />
              </a>
            ) : (
              start
            )}
          </Show>
        </AuthRuntimeBoundary>
      </BrandNavigation>
    </header>
  );
}
