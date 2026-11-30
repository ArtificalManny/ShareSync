// src/components/layout/MobileHeader.jsx
import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Ellipsis, MessageSquarePlus, Search, Sparkles, X } from 'lucide-react';
import { useMobileUtilities } from './MobileUtilitiesContext';
import MobileFloatingMessages from './MobileFloatingMessages';
import NotificationsBell from '../notifications/NotificationsBell';
import OpenShareLogo from '../ui/OpenShareLogo';

function getPageTitle(pathname) {
  if (pathname === '/home') return 'Home';
  if (pathname === '/my-work') return 'My Work';
  if (pathname === '/projects') return 'Projects';
  if (pathname.startsWith('/projects/')) return 'Project';
  if (pathname === '/settings') return 'Settings';
  if (pathname === '/profile' || pathname === '/me') return 'Profile';
  if (pathname === '/discover') return 'Discover';
  if (pathname === '/messages') return 'Messages';
  if (pathname === '/search') return 'Search';
  if (pathname === '/analytics') return 'Analytics';
  if (pathname === '/community') return 'Community';
  return 'OpenShare';
}

export default function MobileHeader({
  onSearchPress,
  unreadCount = 0,
  className = '',
}) {
  const location = useLocation();
  const navigate = useNavigate();
  const title = getPageTitle(location.pathname);
  const utilities = useMobileUtilities();
  const [utilitiesOpen, setUtilitiesOpen] = useState(false);
  const utilityTriggerRef = useRef(null);
  const utilityPanelRef = useRef(null);
  const managed = Boolean(utilities?.active);

  useEffect(() => { setUtilitiesOpen(false); }, [location.key, managed]);
  useEffect(() => {
    if (!utilitiesOpen) return undefined;
    const outside = event => {
      if (!utilityTriggerRef.current?.contains(event.target) &&
          !utilityPanelRef.current?.contains(event.target)) setUtilitiesOpen(false);
    };
    const escape = event => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      setUtilitiesOpen(false);
      utilityTriggerRef.current?.focus();
    };
    document.addEventListener('pointerdown', outside, true);
    document.addEventListener('focusin', outside, true);
    document.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('pointerdown', outside, true);
      document.removeEventListener('focusin', outside, true);
      document.removeEventListener('keydown', escape, true);
    };
  }, [utilitiesOpen]);

  const activateUtility = name => {
    const action = utilities?.actions[name]?.action;
    if (!action) return;
    setUtilitiesOpen(false);
    action();
  };
  const unreadText = unreadCount > 99 ? '99+' : String(unreadCount);

  // mobile-unified-search-v1
  // Mobile Search is a native entry point into the exact same /search
  // route used by the desktop Navbar. SearchPage remains the single
  // source of truth for querying, filters, result grouping and routing.
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [mobileSearchQuery, setMobileSearchQuery] = useState('');

  const openMobileSearch = () => {
    setUtilitiesOpen(false);
    const currentQuery =
      location.pathname === '/search'
        ? new URLSearchParams(location.search).get('q') || ''
        : '';

    setMobileSearchQuery(currentQuery);
    setMobileSearchOpen(true);
  };

  const closeMobileSearch = () => {
    setMobileSearchOpen(false);
  };

  const submitMobileSearch = (event) => {
    event.preventDefault();

    const query = mobileSearchQuery.trim();

    if (!query) {
      return;
    }

    navigate(`/search?q=${encodeURIComponent(query)}`);
    setMobileSearchOpen(false);
  };

  // mobile-notifications-escape-header-clip-v1
  // The NotificationsDropdown is viewport-positioned on mobile.
  // Do not clip it inside the frosted header shell.
  return (
    <header
      data-mobile-utilities-managed={managed ? "true" : undefined}
      className={`
        openshare-mobile-header
        sticky top-0 z-[70] overflow-visible min-[901px]:hidden
        border-b text-slate-900 dark:text-white
        ${className}
      `}
    >

      <div
        className="relative"
        style={{ paddingTop: 'env(safe-area-inset-top, 0px)' }}
      >
        {/* mobile-unified-search-header-mode-v2
            Search mode replaces the normal header row instead of layering
            over it. This keeps the iOS header to exactly one 62px row and
            prevents the close control from wrapping below the input. */}
        {mobileSearchOpen ? (
          <form
            role="search"
            onSubmit={submitMobileSearch}
            className="
              openshare-mobile-search-form
              flex h-[62px] w-full items-center gap-2 px-4
              bg-slate-50/95
              dark:bg-[#0f1014]/95
            "
          >
            <div
              className="
                openshare-mobile-search-field
                flex h-[42px] min-w-0 flex-1 items-center gap-2
                rounded-[14px]
                border border-slate-200/90
                bg-white px-3
                shadow-sm
                dark:border-white/10
                dark:bg-white/[0.06]
              "
            >
              <Search
                className="
                  h-[20px] w-[20px] shrink-0
                  text-slate-400 dark:text-zinc-400
                "
                strokeWidth={2.2}
                aria-hidden="true"
              />

              <input
                type="search"
                value={mobileSearchQuery}
                onChange={(event) =>
                  setMobileSearchQuery(event.target.value)
                }
                placeholder="Search everything..."
                aria-label="Search OpenShare"
                autoFocus
                autoComplete="off"
                enterKeyHint="search"
                className="
                  openshare-mobile-search-input
                  h-[40px] min-w-0 flex-1
                  border-0 bg-transparent p-0
                  text-[16px] font-medium
                  text-slate-900
                  placeholder:text-slate-400
                  outline-none ring-0
                  dark:text-white
                  dark:placeholder:text-zinc-500
                "
                style={{
                  WebkitAppearance: 'none',
                  appearance: 'none',
                }}
              />
            </div>

            <button
              type="button"
              onClick={closeMobileSearch}
              className="
                openshare-mobile-header-control
                flex h-[42px] w-[42px] shrink-0
                items-center justify-center
                active:scale-[0.96]
              "
              aria-label="Close search"
            >
              <X
                className="h-[21px] w-[21px]"
                strokeWidth={2.2}
              />
            </button>
          </form>
        ) : (
          <div className="flex h-[62px] items-center justify-between px-4">
            <div className="flex min-w-0 items-center gap-2.5">
              <OpenShareLogo
                className="h-7 w-7 shrink-0 drop-shadow-[0_0_10px_rgba(124,58,237,0.22)]"
                title="OpenShare"
                animated
              />

              <h1
                className="
                  truncate text-[20px] font-bold leading-none
                  text-slate-900 dark:text-white
                "
                style={{ fontFamily: 'var(--font-ui)' }}
              >
                {title}
              </h1>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={openMobileSearch}
                className="
                  openshare-mobile-header-control
                  flex h-[42px] w-[42px]
                  items-center justify-center
                  active:scale-[0.96]
                "
                aria-label="Search"
              >
                <Search
                  className="h-[21px] w-[21px]"
                  strokeWidth={2.2}
                />
              </button>

              <div
                className="
                  openshare-mobile-header-bell
                  relative flex h-[42px] w-[42px]
                  items-center justify-center
                "
              >
                <NotificationsBell
                  dropdownWidthClassName="!w-[calc(100vw-24px)] !max-w-[420px]"
                  anchorClassName="!fixed !left-1/2 !right-auto !top-[calc(env(safe-area-inset-top,0px)+66px)] !z-[9999] !-translate-x-1/2 !mt-0"
                />
              </div>
              {managed && (
                <button type="button" ref={utilityTriggerRef}
                  data-mobile-utilities-trigger="true" className="os-mobile-utility-trigger"
                  aria-label={unreadCount > 0 ? `Utilities, ${unreadCount} unread messages` : 'Utilities'}
                  aria-expanded={utilitiesOpen} aria-controls={utilitiesOpen ? 'os-mobile-utilities-panel' : undefined}
                  onClick={() => setUtilitiesOpen(open => !open)}>
                  {utilitiesOpen ? <X size={21} aria-hidden="true" /> : <Ellipsis size={21} aria-hidden="true" />}
                  {unreadCount > 0 && <span className="os-mobile-utility-badge os-mobile-utility-trigger-badge" aria-hidden="true">{unreadText}</span>}
                </button>
              )}
            </div>
          </div>
        )}
        {managed && utilitiesOpen && !mobileSearchOpen && (
          <section ref={utilityPanelRef} id="os-mobile-utilities-panel" aria-label="Mobile utilities"
            data-mobile-utilities-panel="true" className="os-mobile-utility-panel">
            <MobileFloatingMessages variant="utility" unreadCount={unreadCount} onActivate={() => {
              utilityTriggerRef.current?.focus();
              setUtilitiesOpen(false);
            }} />
            {utilities.actions.ai && <button type="button" data-mobile-utility-action="ai" className="os-mobile-utility-row"
              onClick={() => activateUtility('ai')}><Sparkles size={20} aria-hidden="true" /><span>AI Coach</span></button>}
            {utilities.actions.feedback && <button type="button" data-mobile-utility-action="feedback" className="os-mobile-utility-row"
              onClick={() => activateUtility('feedback')}><MessageSquarePlus size={20} aria-hidden="true" /><span>Feedback</span></button>}
          </section>
        )}
      </div>

      <style>{`
        /* R2.1: in-flow utility disclosure, no overlay over project content. */
        @media (max-width: 900px) {
          .openshare-mobile-header[data-mobile-utilities-managed="true"] {
            flex-shrink: 0 !important;
          }
          .openshare-mobile-header .os-mobile-utility-trigger,
          .openshare-mobile-header .os-mobile-utility-row {
            box-sizing: border-box !important;
            position: relative !important;
            display: flex !important;
            align-items: center !important;
            flex-shrink: 0 !important;
            gap: 10px !important;
            border: 1px solid #cbd5e1 !important;
            background: #f8fafc !important;
            color: #334155 !important;
            -webkit-text-fill-color: #334155 !important;
            border-radius: 12px !important;
            box-shadow: none !important;
            transform: none !important;
          }
          .openshare-mobile-header .os-mobile-utility-trigger {
            width: 44px !important; min-width: 44px !important;
            height: 44px !important; min-height: 44px !important;
            padding: 0 !important; justify-content: center !important;
          }
          .openshare-mobile-header .os-mobile-utility-panel {
            position: static !important;
            display: flex !important; flex-direction: column !important;
            gap: 6px !important; margin: 0 12px 8px !important;
            padding: 8px !important; max-height: min(200px, 42dvh) !important;
            overflow-y: auto !important; overscroll-behavior: contain;
            border: 1px solid #cbd5e1 !important;
            border-radius: 14px !important; background: #fff !important;
          }
          .openshare-mobile-header .os-mobile-utility-row {
            width: 100% !important; min-width: 0 !important;
            min-height: 44px !important; height: auto !important;
            padding: 8px 12px !important; text-align: left !important;
            font-size: 14px !important; line-height: 20px !important;
            font-weight: 600 !important; justify-content: flex-start !important;
          }
          .openshare-mobile-header .os-mobile-utility-row > svg,
          .openshare-mobile-header .os-mobile-utility-trigger > svg {
            flex: 0 0 auto !important; color: inherit !important;
            stroke: currentColor !important;
          }
          .openshare-mobile-header .os-mobile-utility-badge {
            display: inline-flex !important; align-items: center !important;
            justify-content: center !important; margin-left: auto !important;
            min-width: 20px !important; min-height: 20px !important;
            padding: 0 4px !important; border-radius: 999px !important;
            font-size: 10px !important; line-height: 16px !important;
            font-weight: 700 !important; background: #6d28d9 !important;
            color: #fff !important; -webkit-text-fill-color: #fff !important;
          }
          .openshare-mobile-header .os-mobile-utility-trigger-badge {
            position: absolute !important; right: -4px !important; top: -4px !important;
          }
          html.dark .openshare-mobile-header .os-mobile-utility-trigger,
          html.dark .openshare-mobile-header .os-mobile-utility-row {
            border-color: #475569 !important; background: #25213b !important;
            color: #f8fafc !important; -webkit-text-fill-color: #f8fafc !important;
          }
          html.dark .openshare-mobile-header .os-mobile-utility-panel {
            border-color: #475569 !important; background: #182233 !important;
          }
          .openshare-mobile-header .os-mobile-utility-trigger:focus-visible,
          .openshare-mobile-header .os-mobile-utility-row:focus-visible {
            outline: 2px solid #7c3aed !important; outline-offset: -3px !important;
          }
          html.dark .openshare-mobile-header .os-mobile-utility-trigger:focus-visible,
          html.dark .openshare-mobile-header .os-mobile-utility-row:focus-visible {
            outline-color: #c4b5fd !important;
          }
        }
        /* mobile-search-single-row-v4
           Keep the native mobile Search header to exactly one row.
           Some broader form layout rule is winning inside WKWebView,
           so explicitly own the two-column geometry here. */
        @media (max-width: 900px) {
          .openshare-mobile-search-form {
            display: grid !important;
            grid-template-columns: minmax(0, 1fr) 42px !important;
            grid-template-rows: 62px !important;
            align-items: center !important;
            column-gap: 8px !important;

            width: 100% !important;
            height: 62px !important;
            min-height: 62px !important;
            max-height: 62px !important;

            padding: 0 16px !important;
            margin: 0 !important;
          }

          .openshare-mobile-search-field {
            grid-column: 1 !important;
            grid-row: 1 !important;

            width: 100% !important;
            min-width: 0 !important;
            height: 42px !important;

            margin: 0 !important;
          }

          .openshare-mobile-search-form
            > .openshare-mobile-header-control {
            grid-column: 2 !important;
            grid-row: 1 !important;

            position: static !important;
            inset: auto !important;
            float: none !important;

            width: 42px !important;
            min-width: 42px !important;
            height: 42px !important;
            min-height: 42px !important;

            margin: 0 !important;
            padding: 0 !important;

            justify-self: end !important;
            align-self: center !important;
          }
        }

        /* mobile-search-ios-focus-lock-v3
           WKWebView can still zoom a focused search input when a broader
           form rule wins the cascade. Guarantee a true 16px computed size
           and prevent transforms on this one native-app search control. */
        @media (max-width: 900px) {
          .openshare-mobile-search-input {
            font-size: 16px !important;
            line-height: 20px !important;
            transform: none !important;
            zoom: 1 !important;
            -webkit-text-size-adjust: 100% !important;
          }
        }

        /* Mobile navigation R1.5D-B2: align shell visibility and search colors. */
        @media (max-width: 900px) {
          [data-mobile-app-shell="true"] .openshare-mobile-header {
            display: block !important;
          }
          html.dark [data-mobile-app-shell="true"] .openshare-mobile-header .openshare-mobile-search-form {
            background: #0f1014 !important;
          }
          html.dark [data-mobile-app-shell="true"] .openshare-mobile-header .openshare-mobile-search-field {
            background: #101827 !important;
            border-color: #64748b !important;
          }
          html.dark [data-mobile-app-shell="true"] .openshare-mobile-header .openshare-mobile-search-input {
            background: #101827 !important;
            color: #f8fafc !important;
            -webkit-text-fill-color: #f8fafc !important;
            caret-color: #f8fafc !important;
          }
          html.dark [data-mobile-app-shell="true"] .openshare-mobile-header .openshare-mobile-search-input::placeholder {
            color: #aebed2 !important;
            -webkit-text-fill-color: #aebed2 !important;
            opacity: 1 !important;
          }
        }

        /* openshare-mobile-header-refinement-v1 */
        @media (max-width: 900px) {
          .openshare-mobile-header {
            background: rgba(248, 250, 252, 0.72) !important;
            border-bottom-color: rgba(148, 163, 184, 0.16) !important;
            -webkit-backdrop-filter: saturate(180%) blur(18px) !important;
            backdrop-filter: saturate(180%) blur(18px) !important;
            box-shadow:
              inset 0 1px 0 rgba(255, 255, 255, 0.52),
              0 6px 22px rgba(15, 23, 42, 0.045) !important;
          }

          .openshare-mobile-header-control,
          .openshare-mobile-header-bell > div > button {
            width: 42px !important;
            height: 42px !important;
            min-width: 42px !important;
            min-height: 42px !important;
            padding: 0 !important;

            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;

            border-radius: var(--radius-control, 14px) !important;
            border: 1px solid rgba(148, 163, 184, 0.18) !important;
            background: rgba(255, 255, 255, 0.48) !important;
            color: #475569 !important;

            box-shadow:
              inset 0 1px 0 rgba(255, 255, 255, 0.78),
              0 2px 8px rgba(15, 23, 42, 0.045) !important;

            transition:
              background-color 150ms ease,
              border-color 150ms ease,
              color 150ms ease,
              transform 120ms ease !important;
          }

          .openshare-mobile-header-control:hover,
          .openshare-mobile-header-bell > div > button:hover {
            background: rgba(255, 255, 255, 0.72) !important;
            border-color: rgba(100, 116, 139, 0.24) !important;
            color: #334155 !important;
            transform: none !important;
          }

          .openshare-mobile-header-control:active,
          .openshare-mobile-header-bell > div > button:active {
            transform: scale(0.96) !important;
          }

          .openshare-mobile-header-bell > div > button > svg {
            width: 21px !important;
            height: 21px !important;
            stroke-width: 2.2 !important;
          }

          html.dark .openshare-mobile-header,
          html[data-theme="dark"] .openshare-mobile-header,
          .dark .openshare-mobile-header {
            background: rgba(9, 11, 18, 0.72) !important;
            border-bottom-color: rgba(255, 255, 255, 0.08) !important;
            box-shadow:
              inset 0 1px 0 rgba(255, 255, 255, 0.035),
              0 6px 24px rgba(0, 0, 0, 0.14) !important;
          }

          html.dark .openshare-mobile-header-control,
          html.dark .openshare-mobile-header-bell > div > button,
          html[data-theme="dark"] .openshare-mobile-header-control,
          html[data-theme="dark"] .openshare-mobile-header-bell > div > button,
          .dark .openshare-mobile-header-control,
          .dark .openshare-mobile-header-bell > div > button {
            background: rgba(255, 255, 255, 0.055) !important;
            border-color: rgba(255, 255, 255, 0.09) !important;
            color: #e2e8f0 !important;
            box-shadow:
              inset 0 1px 0 rgba(255, 255, 255, 0.055),
              0 2px 8px rgba(0, 0, 0, 0.12) !important;
          }
        }
      `}</style>
    </header>
  );
}
