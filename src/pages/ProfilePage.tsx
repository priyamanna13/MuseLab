import { useEffect, useState } from 'react';
import GlobalNav from '../components/GlobalNav/GlobalNav';
import { indexedDbSavedProjectsRepository } from '../services/savedProjectsService';
import './ProfilePage.css';

export interface ProfilePageProps {
  returnLabel: string;
  onReturn: () => void;
  onNavigateLanding: () => void;
  onNavigateIdeaMachine: () => void;
  onNavigateStudioWorkspace?: () => void;
  onNavigateSavedProjects: () => void;
  onStartNewProject?: () => void;
}

/**
 * Lightweight editorial Profile & Account UI (/profile).
 * Honest guest state only: zero fake authentication, passwords, or session logic.
 */
export function ProfilePage({
  returnLabel,
  onReturn,
  onNavigateLanding,
  onNavigateIdeaMachine,
  onNavigateStudioWorkspace,
  onNavigateSavedProjects,
  onStartNewProject
}: ProfilePageProps) {
  const [savedCount, setSavedCount] = useState<number | null>(null);
  const [countError, setCountError] = useState(false);

  useEffect(() => {
    let active = true;
    indexedDbSavedProjectsRepository
      .listRecords()
      .then((records) => {
        if (!active) return;
        setSavedCount(records.length);
      })
      .catch(() => {
        if (!active) return;
        setCountError(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const savedValueLabel = countError
    ? 'Unavailable'
    : savedCount === null
      ? 'Loading…'
      : `${savedCount} ${savedCount === 1 ? 'project' : 'projects'}`;

  return (
    <div className="pf-page">
      <div className="pf-backdrop" aria-hidden="true" />

      <GlobalNav
        activeRoute="profile"
        onNavigateLanding={onNavigateLanding}
        onNavigateIdeaMachine={onNavigateIdeaMachine}
        onNavigateStudioWorkspace={onNavigateStudioWorkspace}
        onNavigateSavedProjects={onNavigateSavedProjects}
        onNavigateProfile={() => {
          // Already on /profile
        }}
        onStartNewProject={onStartNewProject}
      />

      <main className="pf-main" aria-label="Profile and account">
        <div className="pf-shell">
          <button
            type="button"
            className="pf-back"
            onClick={onReturn}
          >
            <span aria-hidden="true">←</span>
            <span>{returnLabel}</span>
          </button>

          {/* Identity Header */}
          <section className="pf-identity" aria-labelledby="pf-heading">
            <div className="pf-avatar" aria-hidden="true">
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
              >
                <circle cx="12" cy="8.5" r="3.6" stroke="currentColor" strokeWidth="1.4" />
                <path
                  d="M4.8 19.6c1.6-3.4 4.1-5 7.2-5s5.6 1.6 7.2 5"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
            </div>

            <div className="pf-identity__copy">
              <div className="pf-identity__row">
                <h1 id="pf-heading" className="pf-name">
                  Guest Creator
                </h1>
                <span className="pf-badge">Guest</span>
              </div>
              <p className="pf-sub">
                You are using MuseLab as a guest. Your releases are stored privately
                in this browser via IndexedDB.
              </p>
            </div>
          </section>

          {/* Compact Overview */}
          <section className="pf-section" aria-labelledby="pf-overview-label">
            <h2 id="pf-overview-label" className="pf-section__label">
              Overview
            </h2>

            <div className="pf-rows">
              <div className="pf-row">
                <span className="pf-row__key">Account status</span>
                <span className="pf-row__val">Guest · Local browser</span>
              </div>

              <div className="pf-row">
                <span className="pf-row__key">Saved Projects</span>
                <span className="pf-row__val pf-row__val--inline">
                  <span className="pf-tabular" aria-live="polite">
                    {savedValueLabel}
                  </span>
                  <button
                    type="button"
                    className="pf-link-btn"
                    onClick={onNavigateSavedProjects}
                  >
                    Open
                  </button>
                </span>
              </div>
            </div>
          </section>

          {/* Appearance */}
          <section className="pf-section" aria-labelledby="pf-appearance-label">
            <h2 id="pf-appearance-label" className="pf-section__label">
              Appearance
            </h2>

            <div className="pf-rows">
              <div className="pf-row">
                <span className="pf-row__key">Dark</span>
                <span className="pf-state is-active">Active</span>
              </div>

              <div className="pf-row is-muted" aria-disabled="true">
                <span className="pf-row__key">Light</span>
                <span className="pf-state">Coming soon</span>
              </div>
            </div>
          </section>

          {/* Account Actions (honest placeholders — no fake auth) */}
          <section className="pf-section pf-section--last" aria-labelledby="pf-account-label">
            <h2 id="pf-account-label" className="pf-section__label">
              Account
            </h2>

            <div className="pf-rows">
              <div className="pf-action-row">
                <div className="pf-action-row__copy">
                  <span className="pf-action-row__title">Log in</span>
                  <span className="pf-action-row__hint">
                    Cloud accounts and cross-device sync are not yet available.
                  </span>
                </div>
                <button
                  type="button"
                  className="pf-pill-btn"
                  disabled
                  aria-disabled="true"
                >
                  Coming soon
                </button>
              </div>

              <div className="pf-action-row">
                <div className="pf-action-row__copy">
                  <span className="pf-action-row__title">Log out</span>
                  <span className="pf-action-row__hint">
                    Unavailable while using guest mode.
                  </span>
                </div>
                <button
                  type="button"
                  className="pf-pill-btn"
                  disabled
                  aria-disabled="true"
                >
                  Unavailable
                </button>
              </div>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}

export default ProfilePage;
