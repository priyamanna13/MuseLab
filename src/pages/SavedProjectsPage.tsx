import { useCallback, useEffect, useRef, useState } from 'react';
import MuseLabLogo from '../components/MuseLabLogo/MuseLabLogo';
import {
  buildSavedProjectListItem,
  indexedDbSavedProjectsRepository
} from '../services/savedProjectsService';
import type { SavedProjectListItem } from '../types/savedProjects';
import './SavedProjectsPage.css';

export interface SavedProjectsPageProps {
  onNavigateLanding: () => void;
  onNavigateIdeaMachine: () => void;
  onOpenProject: (projectId: string) => Promise<void>;
}

function formatDateLabel(iso: string): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

export function SavedProjectsPage({
  onNavigateLanding,
  onNavigateIdeaMachine,
  onOpenProject
}: SavedProjectsPageProps) {
  const [items, setItems] = useState<SavedProjectListItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const objectUrlsRef = useRef<string[]>([]);

  const revokePreviewUrls = useCallback(() => {
    for (const url of objectUrlsRef.current) {
      URL.revokeObjectURL(url);
    }
    objectUrlsRef.current = [];
  }, []);

  const loadProjects = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const records = await indexedDbSavedProjectsRepository.listRecords();
      revokePreviewUrls();
      const nextUrls: string[] = [];
      const nextItems = records.map((record) => {
        const { item, createdObjectUrl } = buildSavedProjectListItem(record);
        if (createdObjectUrl) nextUrls.push(createdObjectUrl);
        return item;
      });
      objectUrlsRef.current = nextUrls;
      setItems(nextItems);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Could not load saved projects from browser storage.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [revokePreviewUrls]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadProjects();
    }, 0);
    return () => {
      window.clearTimeout(timer);
      revokePreviewUrls();
    };
  }, [loadProjects, revokePreviewUrls]);

  const handleOpen = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      await onOpenProject(id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not open the saved project.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const handleConfirmDelete = async (id: string) => {
    setBusyId(id);
    setError(null);
    try {
      await indexedDbSavedProjectsRepository.deleteRecord(id);
      setConfirmDeleteId(null);
      await loadProjects();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Could not delete the project.'
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="sp-page" aria-label="Saved Projects gallery">
      <div className="sp-backdrop" aria-hidden="true" />

      <header className="sp-header">
        <div className="sp-header__left">
          <button
            type="button"
            className="sp-logo-btn"
            onClick={onNavigateLanding}
            aria-label="Return to MuseLab landing page"
          >
            <MuseLabLogo className="sp-logo" />
          </button>
          <span className="sp-header__divider" aria-hidden="true">/</span>
          <span className="sp-header__title">Saved Projects</span>
        </div>

        <nav className="sp-header__right" aria-label="Gallery navigation">
          <button
            type="button"
            className="sp-nav-btn"
            onClick={onNavigateIdeaMachine}
          >
            + New Project
          </button>
        </nav>
      </header>

      <main className="sp-main">
        {error && (
          <div className="sp-error" role="alert">
            <span>{error}</span>
            <button
              type="button"
              className="sp-inline-btn"
              onClick={() => void loadProjects()}
            >
              Retry
            </button>
          </div>
        )}

        {isLoading ? (
          <section className="sp-empty" aria-busy="true">
            <p className="sp-empty__eyebrow">Archive</p>
            <h1 className="sp-empty__title">Opening your releases…</h1>
          </section>
        ) : items.length === 0 ? (
          <section className="sp-empty" aria-label="No saved projects yet">
            <p className="sp-empty__eyebrow">Saved Releases</p>
            <h1 className="sp-empty__title">Your shelf is quiet.</h1>
            <p className="sp-empty__body">
              Shape a track, music video, or short film in the Idea Machine and save
              it from Studio to build your archive here.
            </p>
            <button
              type="button"
              className="sp-empty__cta"
              onClick={onNavigateIdeaMachine}
            >
              Start Creating
            </button>
          </section>
        ) : (
          <>
            <section className="sp-intro">
              <div>
                <p className="sp-intro__eyebrow">Archive</p>
                <h1 className="sp-intro__title">Saved Releases</h1>
              </div>
              <span className="sp-intro__count">
                {String(items.length).padStart(2, '0')}{' '}
                {items.length === 1 ? 'release' : 'releases'}
              </span>
            </section>

            {/* Layered, overlapping editorial gallery */}
            <section
              className={`sp-gallery${hoveredId ? ' has-hover' : ''}`}
              aria-label="Layered gallery of saved creative releases"
            >
              {items.map((item, idx) => {
                const isConfirming = confirmDeleteId === item.id;
                const isHovered = hoveredId === item.id;
                const isBusy = busyId === item.id;

                // Subtle alternating editorial offsets for layered gallery depth
                const layerSlot = idx % 5;
                const aspectClass =
                  item.coverAspect === '16:9'
                    ? 'is-wide'
                    : item.coverAspect === '2:3'
                      ? 'is-poster'
                      : 'is-square';

                return (
                  <article
                    key={item.id}
                    className={`sp-release ${aspectClass} sp-slot-${layerSlot}${
                      isHovered ? ' is-hovered' : ''
                    }${isConfirming ? ' is-confirming' : ''}`}
                    style={{ zIndex: isHovered || isConfirming ? 30 : items.length - idx }}
                    onMouseEnter={() => setHoveredId(item.id)}
                    onMouseLeave={() => setHoveredId(null)}
                  >
                    <button
                      type="button"
                      className="sp-release__cover-btn"
                      disabled={isBusy || isConfirming}
                      aria-label={`Open ${item.brief.projectName} in Studio`}
                      onClick={() => void handleOpen(item.id)}
                    >
                      {item.coverPreviewUrl ? (
                        <img
                          src={item.coverPreviewUrl}
                          alt={item.brief.projectName}
                          className="sp-release__img"
                          draggable={false}
                        />
                      ) : (
                        <span className="sp-release__placeholder">
                          <span className="sp-release__ph-format">
                            {item.brief.categoryLabel}
                          </span>
                          <strong className="sp-release__ph-name">
                            {item.brief.projectName}
                          </strong>
                          <span className="sp-release__ph-meta">
                            {item.brief.genre} · {item.brief.mood}
                          </span>
                          {item.isPlaceholderCover && (
                            <span className="sp-release__ph-tag">
                              Placeholder Cover
                            </span>
                          )}
                        </span>
                      )}

                      <span className="sp-release__scrim" aria-hidden="true" />

                      <span className="sp-release__caption">
                        <span className="sp-release__meta">
                          {item.brief.categoryLabel} · {item.brief.genre}
                        </span>
                        <strong className="sp-release__name">
                          {item.brief.projectName}
                        </strong>
                        <span className="sp-release__date">
                          Updated {formatDateLabel(item.updatedAt)}
                        </span>
                      </span>
                    </button>

                    <div className="sp-release__actions">
                      {isConfirming ? (
                        <div className="sp-confirm" role="group" aria-label="Confirm deletion">
                          <span>Delete release?</span>
                          <button
                            type="button"
                            className="sp-action-btn is-danger"
                            disabled={isBusy}
                            onClick={() => void handleConfirmDelete(item.id)}
                          >
                            {isBusy ? 'Deleting…' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            className="sp-action-btn"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(null)}
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            type="button"
                            className="sp-action-btn is-primary"
                            disabled={isBusy}
                            onClick={() => void handleOpen(item.id)}
                          >
                            {isBusy ? 'Opening…' : 'Open'}
                          </button>
                          <button
                            type="button"
                            className="sp-action-btn"
                            disabled={isBusy}
                            onClick={() => setConfirmDeleteId(item.id)}
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </div>
                  </article>
                );
              })}
            </section>
          </>
        )}
      </main>
    </div>
  );
}

export default SavedProjectsPage;
