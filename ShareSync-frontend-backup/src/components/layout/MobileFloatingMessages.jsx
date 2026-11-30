// src/components/layout/MobileFloatingMessages.jsx
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { MessageCircle } from 'lucide-react';

export default function MobileFloatingMessages({
  unreadCount = 0,
  targetPath = '/messages',
  className = '',
  variant = 'floating',
  onActivate,
}) {
  const navigate = useNavigate();

  const badgeText = unreadCount > 99 ? '99+' : String(unreadCount);

  const handlePress = () => {
    onActivate?.();
    try {
      const event = new CustomEvent('openshare:mobile-messages-press', {
        cancelable: true,
        detail: { targetPath },
      });

      window.dispatchEvent(event);

      if (event.defaultPrevented) return;
    } catch {}

    navigate(targetPath);
  };

  if (variant === 'utility') {
    return (
      <button type="button" data-mobile-utility-action="messages"
        className="os-mobile-utility-row" onClick={handlePress}
        aria-label={unreadCount > 0 ? `Messages, ${unreadCount} unread` : 'Messages'}>
        <MessageCircle size={20} aria-hidden="true" />
        <span>Messages</span>
        {unreadCount > 0 && <span className="os-mobile-utility-badge" data-mobile-messages-badge="true">{badgeText}</span>}
      </button>
    );
  }

  return (
    <>
    <button
      data-mobile-utility="messages"
      type="button"
      onClick={handlePress}
      aria-label={unreadCount > 0 ? `${unreadCount} unread messages` : 'Open messages'}
      title="Messages"
      className={`
        fixed right-4 bottom-[calc(9rem+env(safe-area-inset-bottom,0px))]
        z-[74] flex h-[52px] w-[52px] items-center justify-center min-[901px]:hidden
        rounded-full border border-white/70
        bg-white/85 text-slate-700
        shadow-[0_18px_45px_rgba(15,23,42,0.18)]
        backdrop-blur-2xl transition active:scale-95
        dark:border-white/10 dark:bg-zinc-950/78 dark:text-white
        ${className}
      `}
    >
      <span data-mobile-messages-gloss="true" aria-hidden="true" className="absolute inset-0 rounded-full bg-gradient-to-br from-white/95 via-white/75 to-violet-100/70 dark:from-white/12 dark:via-white/8 dark:to-violet-500/10" />

      <MessageCircle className="relative h-5.5 w-5.5 text-slate-700 dark:text-white" strokeWidth={2.35} />

      {unreadCount > 0 && (
        <span data-mobile-messages-badge="true" className="absolute -right-1 -top-1 grid min-h-5 min-w-5 place-items-center rounded-full bg-gradient-to-br from-fuchsia-500 to-violet-600 px-1 text-[10px] font-black leading-none text-white shadow-lg shadow-fuchsia-500/30">
          {badgeText}
        </span>
      )}
    </button>
    <style>{`
      /* Mobile navigation R1.5D-B2: stable Messages contrast over any page surface. */
      @media (max-width: 900px) {
        [data-mobile-app-shell="true"] [data-mobile-utility="messages"] {
          display: flex !important;
        }
        html.dark [data-mobile-app-shell="true"] [data-mobile-utility="messages"] {
          background: #25213b !important;
          border-color: #64748b !important;
          color: #f8fafc !important;
          -webkit-backdrop-filter: none !important;
          backdrop-filter: none !important;
        }
        html.dark [data-mobile-app-shell="true"] [data-mobile-utility="messages"] > [data-mobile-messages-gloss="true"] {
          display: none !important;
        }
        html.dark [data-mobile-app-shell="true"] [data-mobile-utility="messages"] > svg {
          color: #f8fafc !important;
          stroke: currentColor !important;
        }
        html.dark [data-mobile-app-shell="true"] [data-mobile-utility="messages"] > [data-mobile-messages-badge="true"] {
          background: #6d28d9 !important;
          color: #fff !important;
          -webkit-text-fill-color: #fff !important;
          text-shadow: none !important;
        }
      }
    `}</style>
    </>
  );
}
