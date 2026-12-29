import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import MuseLabLogo from '../MuseLabLogo/MuseLabLogo';
import './GlobalNav.css';

export type MuseLabRoute = 'landing' | 'idea-machine' | 'studio' | 'saved' | 'profile';

export interface GlobalNavProps {
  activeRoute: MuseLabRoute;
  /** Optional subtle context label next to logo (e.g. project name in Studio) */
  contextLabel?: string;
  /** Optional single contextual action placed beside the profile/menu controls */
  contextualAction?: ReactNode;
  /** Overlay mode for full-viewport Landing Page hero */
  variant?: 'default' | 'overlay';
  onNavigateLanding: () => void;
  onNavigateIdeaMachine: () => void;
  onNavigateStudioWorkspace?: () => void;
  onNavigateSavedProjects: () => void;
  onNavigateProfile?: () => void;
  onStartNewProject?: () => void;
}

/**
 * Single shared Global Navigation across Landing (/), Idea Machine (/studio),
 * and Studio (/studio/workspace).
 * Structure: MuseLab wordmark | [contextual action] · Profile circle · Hamburger drawer.
 */
export function GlobalNav({
  activeRoute,
  contextLabel,
  contextualAction,
  variant = 'default',
  onNavigateLanding,
  onNavigateIdeaMachine,
  onNavigateStudioWorkspace,
  onNavigateSavedProjects,
  onNavigateProfile,
  onStartNewProject
}: GlobalNavProps) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showProfileNotice, setShowProfileNotice] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);

  const closeMenu = useCallback(() => {
    setIsMenuOpen(false);
    setShowProfileNotice(false);
    window.setTimeout(() => {
      triggerRef.current?.focus({ preventScroll: true });
    }, 0);
  }, []);

  useEffect(() => {
    if (!isMenuOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const drawer = drawerRef.current;
    const focusables = drawer
      ? Array.from(
          drawer.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
          )
        )
      : [];
    focusables[0]?.focus({ preventScroll: true });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeMenu();
        return;
      }
      if (e.key === 'Tab' && focusables.length > 0) {
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [isMenuOpen, closeMenu]);

  const handleNav = (fn: () => void) => {
    setIsMenuOpen(false);
    setShowProfileNotice(false);
    fn();
  };

  return (
    <>
      <header className={`gnav gnav--${variant}`}>
        <div className="gnav__left">
          <button
            type="button"
            className="gnav__logo-btn"
            onClick={onNavigateLanding}
            aria-label="Return to MuseLab home"
          >
            <MuseLabLogo className="gnav__logo" />
          </button>

          {contextLabel && (
            <>
              <span className="gnav__divider" aria-hidden="true">/</span>
              <span className="gnav__context" title={contextLabel}>
                {contextLabel}
              </span>
            </>
          )}
        </div>

        <div className="gnav__right">
          {contextualAction && (
            <div className="gnav__contextual">{contextualAction}</div>
          )}

          <button
            type="button"
            className={`gnav__profile-btn${activeRoute === 'profile' ? ' is-active' : ''}`}
            aria-label="Open profile and account"
            aria-current={activeRoute === 'profile' ? 'page' : undefined}
            onClick={() => {
              if (onNavigateProfile) {
                onNavigateProfile();
              } else {
                setIsMenuOpen(true);
                setShowProfileNotice(true);
              }
            }}
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="12" cy="8.5" r="3.5" stroke="currentColor" strokeWidth="1.5" />
              <path
                d="M5 19.5c1.5-3.3 4-4.8 7-4.8s5.5 1.5 7 4.8"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </button>

          <button
            ref={triggerRef}
            type="button"
            className="gnav__menu-btn"
            aria-expanded={isMenuOpen}
            aria-controls="gnav-drawer"
            aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setIsMenuOpen((prev) => !prev)}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M4 7h16M4 12h16M4 17h16"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </div>
      </header>

      {isMenuOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="gnav-backdrop"
            onClick={closeMenu}
            role="presentation"
          >
            <aside
              id="gnav-drawer"
              ref={drawerRef}
              role="dialog"
              aria-modal="true"
              aria-label="MuseLab navigation"
              className="gnav-drawer"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="gnav-drawer__head">
                <span className="gnav-drawer__title">Menu</span>
                <button
                  type="button"
                  className="gnav-drawer__close"
                  aria-label="Close navigation menu"
                  onClick={closeMenu}
                >
                  Close
                </button>
              </div>

              <nav className="gnav-drawer__nav" aria-label="Primary navigation">
                <button
                  type="button"
                  className={`gnav-drawer__link${activeRoute === 'landing' ? ' is-active' : ''}`}
                  aria-current={activeRoute === 'landing' ? 'page' : undefined}
                  onClick={() => handleNav(onNavigateLanding)}
                >
                  <span>Home</span>
                </button>

                <button
                  type="button"
                  className={`gnav-drawer__link${activeRoute === 'idea-machine' ? ' is-active' : ''}`}
                  aria-current={activeRoute === 'idea-machine' ? 'page' : undefined}
                  onClick={() =>
                    handleNav(() => {
                      if (activeRoute !== 'idea-machine') onNavigateIdeaMachine();
                    })
                  }
                >
                  <span>Idea Machine</span>
                </button>

                {(onNavigateStudioWorkspace || activeRoute === 'studio') && (
                  <button
                    type="button"
                    className={`gnav-drawer__link${activeRoute === 'studio' ? ' is-active' : ''}`}
                    aria-current={activeRoute === 'studio' ? 'page' : undefined}
                    onClick={() =>
                      handleNav(() => {
                        if (activeRoute !== 'studio' && onNavigateStudioWorkspace) {
                          onNavigateStudioWorkspace();
                        }
                      })
                    }
                  >
                    <span>Studio</span>
                  </button>
                )}

                <button
                  type="button"
                  className={`gnav-drawer__link${activeRoute === 'saved' ? ' is-active' : ''}`}
                  aria-current={activeRoute === 'saved' ? 'page' : undefined}
                  onClick={() => handleNav(onNavigateSavedProjects)}
                >
                  <span>Saved Projects</span>
                </button>

                {onNavigateProfile && (
                  <button
                    type="button"
                    className={`gnav-drawer__link${activeRoute === 'profile' ? ' is-active' : ''}`}
                    aria-current={activeRoute === 'profile' ? 'page' : undefined}
                    onClick={() => handleNav(onNavigateProfile)}
                  >
                    <span>Profile</span>
                  </button>
                )}

                {onStartNewProject && (
                  <button
                    type="button"
                    className="gnav-drawer__link gnav-drawer__link--new"
                    onClick={() => handleNav(onStartNewProject)}
                  >
                    <span>+ New Project</span>
                  </button>
                )}
              </nav>

              <div className="gnav-drawer__section">
                <button
                  type="button"
                  className="gnav-drawer__row"
                  aria-expanded={showProfileNotice}
                  onClick={() => setShowProfileNotice((prev) => !prev)}
                >
                  <span className="gnav-drawer__row-label">Profile &amp; Sign in</span>
                  <span className="gnav-drawer__row-meta">Local</span>
                </button>

                {showProfileNotice && (
                  <p className="gnav-drawer__note">
                    Accounts and cloud sign-in are not yet enabled. Your projects are
                    currently saved privately in this browser via IndexedDB.
                  </p>
                )}

                <div className="gnav-drawer__row is-disabled" aria-disabled="true">
                  <span className="gnav-drawer__row-label">Appearance</span>
                  <span className="gnav-drawer__row-meta">Dark · Light later</span>
                </div>
              </div>
            </aside>
          </div>,
          document.body
        )}
    </>
  );
}

export default GlobalNav;
