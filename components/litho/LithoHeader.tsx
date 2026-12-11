"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useClerk, useUser } from "@clerk/nextjs";
import { BarChart3, BookOpen, ChevronDown, ClipboardList, GraduationCap, Headphones, Home, Layers, ListChecks, LogOut, Menu, PenLine, Settings, ShieldCheck, UserRound } from "lucide-react";
import gsap from "gsap";
import "./litho-header.css";

type LithoHeaderProps = {
  clerkEnabled?: boolean;
  isHome?: boolean;
  activePath?: string;
};

type Account = {
  name: string;
  email: string;
  imageUrl: string;
  isAdmin: boolean;
};

function ClerkHeader(props: LithoHeaderProps) {
  const { user, isLoaded } = useUser();
  const { signOut } = useClerk();
  return (
    <HeaderView
      {...props}
      account={user ? {
        name: user.fullName || user.username || "Your account",
        email: user.primaryEmailAddress?.emailAddress ?? "",
        imageUrl: user.imageUrl,
        isAdmin: user.publicMetadata.role === "admin",
      } : undefined}
      isAccountLoading={!isLoaded}
      onSignOut={() => signOut({ redirectUrl: "/" })}
    />
  );
}

export function LithoHeader(props: LithoHeaderProps = {}) {
  return props.clerkEnabled ? <ClerkHeader {...props} /> : <HeaderView {...props} />;
}

function HeaderView({
  isHome: isHomeProp,
  activePath: activePathProp,
  account,
  isAccountLoading = false,
  onSignOut,
}: LithoHeaderProps & {
  account?: Account;
  isAccountLoading?: boolean;
  onSignOut?: () => Promise<unknown>;
}) {
  const hasAccount = Boolean(account);
  const pathname = usePathname() || "/";
  const isHome = isHomeProp ?? pathname === "/";
  const activePath = activePathProp ?? pathname;
  const headerRef = useRef<HTMLElement | null>(null);
  const menuId = useId();
  const [isMobile, setIsMobile] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  useEffect(() => {
    const media = window.matchMedia("(max-width: 1023px)");
    const update = () => setIsMobile(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    const header = headerRef.current;
    if (!header) return;
    const parent = header.querySelector<HTMLElement>(".litho-has-dropdown");
    const list = header.querySelector<HTMLElement>(".litho-dropdown");
    const trigger = header.querySelector<HTMLButtonElement>(".litho-burger");
    const items = Array.from(header.querySelectorAll<HTMLElement>(".litho-dropdown > li"));
    if (!parent || !list || !trigger) return;

    gsap.set(list, { autoAlpha: 0, clearProps: "backgroundColor" });
    gsap.set(items, { clearProps: "all" });
    trigger.setAttribute("aria-expanded", "false");
    list.inert = true;
    const menuTl = gsap.timeline({
      paused: true,
      onStart: () => { gsap.set(list, { autoAlpha: 1 }); },
      onReverseComplete: () => { gsap.set(list, { autoAlpha: 0 }); },
    });
    if (isMobile) {
      menuTl.fromTo(list,
        { backgroundColor: "rgba(12,10,7,0)" },
        { backgroundColor: "rgba(12,10,7,0.96)", duration: 0.25 }, 0);
    }
    menuTl.from(items,
      { duration: 0.45, ease: "back.out(1.7)", autoAlpha: 0, y: -40, stagger: { amount: 0.18 } }, 0);

    let open = false;
    const setOpen = (value: boolean) => {
      open = value;
      trigger.setAttribute("aria-expanded", String(value));
      list.inert = !value;
      if (value) menuTl.play();
      else menuTl.reverse();
    };
    const onEnter = () => { if (!isMobile) setOpen(true); };
    const onLeave = () => {
      if (!isMobile && !parent.contains(document.activeElement)) setOpen(false);
    };
    const onClick = () => setOpen(!open);
    const onFocus = (event: FocusEvent) => {
      if (event.target !== trigger) setOpen(true);
    };
    const onBlur = (event: FocusEvent) => {
      if (!(event.relatedTarget instanceof Node) || !parent.contains(event.relatedTarget)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        trigger.focus();
        setOpen(false);
        return;
      }
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      setOpen(true);
      menuTl.progress(1);
      const links = Array.from(list.querySelectorAll<HTMLElement>("a, button:not(:disabled)"))
        .filter((element) => element.getClientRects().length > 0);
      const current = links.indexOf(document.activeElement as HTMLElement);
      const next = event.key === "Home" ? 0 : event.key === "End" ? links.length - 1
        : event.key === "ArrowUp" ? (current <= 0 ? links.length - 1 : current - 1)
        : (current + 1) % links.length;
      links[next]?.focus();
    };
    const onOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !parent.contains(event.target)) setOpen(false);
    };
    const onItemClick = (event: MouseEvent) => {
      if (event.target instanceof Element && event.target.closest("a, button")) {
        setOpen(false);
      }
    };

    parent.addEventListener("mouseenter", onEnter);
    parent.addEventListener("mouseleave", onLeave);
    trigger.addEventListener("click", onClick);
    parent.addEventListener("focusin", onFocus);
    parent.addEventListener("focusout", onBlur);
    parent.addEventListener("keydown", onKey);
    list.addEventListener("click", onItemClick);
    document.addEventListener("pointerdown", onOutside);
    return () => {
      parent.removeEventListener("mouseenter", onEnter);
      parent.removeEventListener("mouseleave", onLeave);
      trigger.removeEventListener("click", onClick);
      parent.removeEventListener("focusin", onFocus);
      parent.removeEventListener("focusout", onBlur);
      parent.removeEventListener("keydown", onKey);
      list.removeEventListener("click", onItemClick);
      document.removeEventListener("pointerdown", onOutside);
      menuTl.kill();
    };
  }, [pathname, isMobile, hasAccount]);

  const links = [
    { href: isHome ? "#home" : "/", label: "Home", icon: Home },
    ...(isHome ? [{ href: "#craft", label: "Curriculum", icon: BookOpen }, { href: "#guild", label: "HSK Pathway", icon: GraduationCap }] : []),
    { href: "/hsk-exams", label: "HSK Exams", icon: ClipboardList },
    { href: "/learn", label: "Learn Chinese", icon: BookOpen },
    { href: "/learn/hsk/listening", label: "Listening Lab", icon: Headphones },
    { href: "/learn/characters", label: "Character Lab", icon: PenLine },
    { href: "/quizzes", label: "Quizzes", icon: ListChecks },
    { href: "/vocabulary", label: "Vocabulary", icon: Layers },
    ...(account ? [
      { href: "/profile", label: "Learning dashboard", icon: UserRound },
      { href: "/profile/progress", label: "Your progress", icon: BarChart3 },
      { href: "/profile/review", label: "Review queue", icon: ListChecks },
      { href: "/profile/settings", label: "Account settings", icon: Settings },
      ...(account.isAdmin ? [{ href: "/admin", label: "Admin dashboard", icon: ShieldCheck }] : []),
    ] : []),
  ];

  return (
    <header id="main-header" ref={headerRef}>
      <nav aria-label="Primary">
        <Link aria-label="Mandario home" className="litho-logo" href={isHome ? "#home" : "/"} prefetch={false}>
          MANDARI<i />
        </Link>
        <div className="litho-nav-actions">
          <ul className="litho-nav-list">
            <li className="litho-primary-link"><Link className={activePath.startsWith("/learn") && !activePath.startsWith("/learn/hsk/listening") && !activePath.startsWith("/learn/characters") ? "litho-nav-active" : undefined} href="/learn" prefetch={false}>Learn Chinese</Link></li>
            <li className="litho-primary-link">
              <Link className={activePath.startsWith("/learn/hsk/listening") ? "litho-nav-active" : undefined} href="/learn/hsk/listening" prefetch={false}>Listening Lab</Link>
            </li>
            <li className="litho-primary-link">
              <Link aria-current={pathname === "/learn/characters" ? "page" : undefined} className={activePath.startsWith("/learn/characters") ? "litho-nav-active" : undefined} href="/learn/characters" prefetch={false}>Character Lab</Link>
            </li>
            <li className="litho-primary-link">
              <Link className={activePath.startsWith("/hsk-exams") ? "litho-nav-active" : undefined} href="/hsk-exams" prefetch={false}>HSK Exams</Link>
            </li>
            <li className="litho-primary-link">
              <Link className={activePath.startsWith("/vocabulary") ? "litho-nav-active" : undefined} href="/vocabulary" prefetch={false}>Vocabulary</Link>
            </li>
            <li className="litho-has-dropdown">
              <button aria-controls={menuId} aria-expanded="false" aria-label={account ? "Open account menu" : "Open navigation menu"}
                className={`litho-burger ${account ? "litho-avatar-trigger" : ""}`} type="button">
                {account ? (
                  <>
                    {account.imageUrl ? <Image unoptimized loading="eager" alt="" height={32} src={account.imageUrl} width={32} /> : <UserRound aria-hidden="true" size={24} />}
                    <ChevronDown aria-hidden="true" size={15} />
                  </>
                ) : <Menu aria-hidden="true" size={24} />}
              </button>
              <ul aria-label={account ? "Account and navigation" : "Site navigation"} className="litho-dropdown" id={menuId}>
                {account && (
                  <li className="litho-menu-identity">
                    <strong>{account.name}</strong>
                    <span>{account.email}</span>
                  </li>
                )}
                {links.map(({ href, label, icon: Icon }) => (
                  <li key={href}><Link aria-current={pathname === href ? "page" : undefined} href={href} prefetch={false}><Icon aria-hidden="true" className="litho-menu-icon" size={18} />{label}</Link></li>
                ))}
                {account && (
                  <li>
                    <button className="litho-menu-logout" disabled={isSigningOut} onClick={async () => {
                      setIsSigningOut(true);
                      setSignOutError(null);
                      try { await onSignOut?.(); } catch {
                        setIsSigningOut(false);
                        setSignOutError("Could not log out. Please try again.");
                      }
                    }} type="button"><LogOut aria-hidden="true" className="litho-menu-icon" size={18} />{isSigningOut ? "Logging out…" : "Log out"}</button>
                  </li>
                )}
                {signOutError && <li className="litho-menu-error" role="alert">{signOutError}</li>}
                <li className="litho-close"><button type="button">close</button></li>
              </ul>
            </li>
          </ul>
          {!account && (
            <div className="litho-account-links">
              {isAccountLoading ? <span aria-label="Loading account" className="litho-account-loading" /> : (
                <>
                  <Link className="litho-sign-in" href="/sign-in" prefetch={false}>Sign in</Link>
                  <Link className="litho-join" href="/sign-up" prefetch={false}>Join <span aria-hidden="true">↗</span></Link>
                </>
              )}
            </div>
          )}
        </div>
      </nav>
    </header>
  );
}
