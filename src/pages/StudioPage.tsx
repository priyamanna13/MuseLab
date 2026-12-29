import { useCallback, useEffect, useRef, useState } from 'react';
import GlobalNav from '../components/GlobalNav/GlobalNav';
import GenerationFlowCanvas from '../components/Studio/GenerationFlowCanvas';
import ProjectAssetsSidebar from '../components/Studio/ProjectAssetsSidebar';
import ReleaseCdStage from '../components/Studio/ReleaseCdStage';
import ReleaseMetadata from '../components/Studio/ReleaseMetadata';
import {
  extractVideoFrame,
  geminiStudioGenerationService,
  type StudioGenerationService
} from '../services/studioGenerationService';
import type {
  CoverVariation,
  StudioModuleId,
  StudioProjectContext,
  StudioWorkspaceState
} from '../types/studio';
import { buildBriefSignature, COVER_FORMAT_COPY } from '../types/studio';
import './StudioPage.css';

export interface StudioPageProps {
  project: StudioProjectContext | null;
  workspace: StudioWorkspaceState;
  savedProjectId: string | null;
  lastGeneratedBriefKey: string | null;
  onGeneratedBriefKeyChange: (key: string | null) => void;
  isSavingProject: boolean;
  onSaveProject: () => Promise<void>;
  onWorkspaceChange: React.Dispatch<React.SetStateAction<StudioWorkspaceState>>;
  onNavigateLanding: () => void;
  onNavigateSavedProjects: () => void;
  onNavigateProfile?: () => void;
  onBackToIdeaMachine: () => void;
  onStartNewProject?: () => void;
  generationService?: StudioGenerationService;
}

export function StudioPage({
  project,
  workspace,
  savedProjectId,
  lastGeneratedBriefKey,
  onGeneratedBriefKeyChange,
  isSavingProject,
  onSaveProject,
  onWorkspaceChange,
  onNavigateLanding,
  onNavigateSavedProjects,
  onNavigateProfile,
  onBackToIdeaMachine,
  onStartNewProject,
  generationService = geminiStudioGenerationService
}: StudioPageProps) {
  const [toast, setToast] = useState<string | null>(null);
  const [isBriefDrawerOpen, setIsBriefDrawerOpen] = useState(false);
  const briefTriggerRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLElement>(null);
  const workflowSectionRef = useRef<HTMLDivElement>(null);
  const toastTimerRef = useRef<number | null>(null);
  const autoStartedSignatureRef = useRef<string | null>(null);
  const inFlightRef = useRef({
    cover: false,
    titles: false,
    description: false,
    hashtags: false
  });

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2400);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const closeBriefDrawer = useCallback(() => {
    setIsBriefDrawerOpen(false);
    window.setTimeout(() => {
      briefTriggerRef.current?.focus({ preventScroll: true });
    }, 0);
  }, []);

  useEffect(() => {
    if (!isBriefDrawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const drawer = drawerRef.current;
    const focusables = drawer
      ? Array.from(
          drawer.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), video, audio, [tabindex]:not([tabindex="-1"])'
          )
        )
      : [];
    focusables[0]?.focus({ preventScroll: true });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeBriefDrawer();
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
  }, [isBriefDrawerOpen, closeBriefDrawer]);

  const handleJumpToCoverControls = useCallback(() => {
    const el =
      document.getElementById('rm-cover-heading')?.closest('section') ??
      document.getElementById('rm-cover-heading') ??
      workflowSectionRef.current;
    if (!el) return;
    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
  }, []);

  const handleSaveWithFeedback = useCallback(async () => {
    const isUpdate = Boolean(savedProjectId);
    try {
      await onSaveProject();
      showToast(isUpdate ? 'Project updated' : 'Project saved');
    } catch {
      showToast('Could not save project');
    }
  }, [onSaveProject, savedProjectId, showToast]);

  const handleSelectModule = useCallback(
    (moduleId: StudioModuleId) => {
      onWorkspaceChange((prev) =>
        prev.selectedModule === moduleId ? prev : { ...prev, selectedModule: moduleId }
      );
    },
    [onWorkspaceChange]
  );

  const handleCopyText = useCallback(
    async (label: string, text: string) => {
      if (!text.trim()) return;
      try {
        await navigator.clipboard.writeText(text);
        showToast(`${label} copied`);
      } catch {
        showToast(`Could not copy ${label.toLowerCase()}`);
      }
    },
    [showToast]
  );

  const handleGenerateCover = useCallback(
    async (opts?: { silent?: boolean; resetOutputs?: boolean; count?: 1 | 3 }) => {
      if (!project || inFlightRef.current.cover) return;
      inFlightRef.current.cover = true;
      const requestedCount = opts?.count === 3 ? 3 : 1;
      onWorkspaceChange((prev) => {
        const hasUserSelection =
          prev.cover.selectedId &&
          (prev.cover.customUpload?.id === prev.cover.selectedId ||
            prev.cover.videoFrames.some((f) => f.id === prev.cover.selectedId));
        return {
          ...prev,
          cover: {
            ...prev.cover,
            status: 'generating',
            error: null,
            variations: opts?.resetOutputs ? [] : prev.cover.variations,
            selectedId:
              opts?.resetOutputs && !hasUserSelection ? null : prev.cover.selectedId
          }
        };
      });

      try {
        const incoming = await generationService.generateCoverVariations(project, {
          count: requestedCount
        });
        onWorkspaceChange((prev) => {
          const existing = opts?.resetOutputs ? [] : prev.cover.variations;
          const existingIds = new Set(existing.map((v) => v.id));
          const stamp = Date.now();
          const appended = incoming.map((v, idx) => {
            const nextNumber = existing.length + idx + 1;
            const uniqueId = existingIds.has(v.id)
              ? `${v.id}-${stamp}-${idx + 1}`
              : v.id;
            return {
              ...v,
              id: uniqueId,
              label:
                existing.length === 0 && incoming.length === 1
                  ? v.label
                  : `AI Cover ${nextNumber}`
            };
          });
          const mergedVariations = [...existing, ...appended];

          // Preserve ANY existing valid selection (custom upload, video frame, OR original AI cover).
          const hasValidSelection =
            prev.cover.selectedId !== null &&
            (prev.cover.customUpload?.id === prev.cover.selectedId ||
              prev.cover.videoFrames.some((f) => f.id === prev.cover.selectedId) ||
              mergedVariations.some((v) => v.id === prev.cover.selectedId));
          const firstRealVariation = mergedVariations.find(
            (v) => !v.isPlaceholder && Boolean(v.imageUrl)
          );
          return {
            ...prev,
            cover: {
              ...prev.cover,
              status: 'completed',
              error: null,
              variations: mergedVariations,
              selectedId: hasValidSelection
                ? prev.cover.selectedId
                : (firstRealVariation?.id ?? null),
              lastUpdatedAt: new Date().toISOString()
            }
          };
        });
        if (!opts?.silent) {
          showToast(
            requestedCount === 3
              ? '3 more variations added'
              : 'Cover artwork ready'
          );
        }
      } catch (err) {
        onWorkspaceChange((prev) => ({
          ...prev,
          cover: {
            ...prev.cover,
            status: 'error',
            error: err instanceof Error ? err.message : 'Cover generation failed.'
          }
        }));
      } finally {
        inFlightRef.current.cover = false;
      }
    },
    [generationService, onWorkspaceChange, project, showToast]
  );

  const handleSelectCover = useCallback(
    (coverId: string) => {
      onWorkspaceChange((prev) => ({
        ...prev,
        cover: { ...prev.cover, selectedId: coverId }
      }));
      showToast('Cover updated in preview');
    },
    [onWorkspaceChange, showToast]
  );

  const handleUploadCustomCover = useCallback(
    (file: File) => {
      if (!project) return;
      const formatCopy = COVER_FORMAT_COPY[project.brief.category];
      const objectUrl = URL.createObjectURL(file);
      const customItem: CoverVariation = {
        id: `custom-upload-${Date.now()}`,
        label: file.name,
        source: 'custom-upload',
        imageUrl: objectUrl,
        aspect: formatCopy.aspect,
        isPlaceholder: false,
        fileName: file.name,
        mimeType: file.type
      };

      onWorkspaceChange((prev) => {
        if (prev.cover.customUpload?.imageUrl) {
          URL.revokeObjectURL(prev.cover.customUpload.imageUrl);
        }
        return {
          ...prev,
          cover: {
            ...prev.cover,
            status: 'completed',
            error: null,
            customUpload: customItem,
            selectedId: customItem.id,
            lastUpdatedAt: new Date().toISOString()
          }
        };
      });
      showToast('Custom cover selected');
    },
    [onWorkspaceChange, project, showToast]
  );

  const handleRemoveCustomCover = useCallback(() => {
    onWorkspaceChange((prev) => {
      const removedId = prev.cover.customUpload?.id;
      if (prev.cover.customUpload?.imageUrl) {
        URL.revokeObjectURL(prev.cover.customUpload.imageUrl);
      }
      const nextSelected =
        prev.cover.selectedId === removedId ? null : prev.cover.selectedId;
      return {
        ...prev,
        cover: {
          ...prev.cover,
          customUpload: null,
          selectedId: nextSelected
        }
      };
    });
    showToast('Custom cover removed');
  }, [onWorkspaceChange, showToast]);

  const handleCaptureVideoFrame = useCallback(
    async (timeSeconds: number) => {
      if (!project?.mediaAsset?.objectUrl || project.mediaAsset.kind !== 'video') {
        throw new Error('No uploaded video available for frame extraction.');
      }
      const dataUrl = await extractVideoFrame(project.mediaAsset.objectUrl, timeSeconds);
      const formatCopy = COVER_FORMAT_COPY[project.brief.category];
      const frame: CoverVariation = {
        id: `frame-${Date.now()}`,
        label: `Captured frame (${Math.round(timeSeconds)}s)`,
        source: 'video-frame',
        imageUrl: dataUrl,
        aspect: formatCopy.aspect,
        isPlaceholder: false,
        frameTimeSeconds: timeSeconds
      };

      onWorkspaceChange((prev) => ({
        ...prev,
        cover: {
          ...prev.cover,
          status: 'completed',
          error: null,
          videoFrames: [frame, ...prev.cover.videoFrames].slice(0, 8),
          selectedId: frame.id,
          lastUpdatedAt: new Date().toISOString()
        }
      }));
      showToast('Video frame selected');
    },
    [onWorkspaceChange, project, showToast]
  );

  const handleRemoveVideoFrame = useCallback(
    (frameId: string) => {
      onWorkspaceChange((prev) => {
        const remaining = prev.cover.videoFrames.filter((f) => f.id !== frameId);
        const nextSelected =
          prev.cover.selectedId === frameId ? null : prev.cover.selectedId;
        return {
          ...prev,
          cover: {
            ...prev.cover,
            videoFrames: remaining,
            selectedId: nextSelected
          }
        };
      });
      showToast('Captured frame removed');
    },
    [onWorkspaceChange, showToast]
  );

  const handleGenerateTitles = useCallback(
    async (opts?: { silent?: boolean; resetOutputs?: boolean }) => {
      if (!project || inFlightRef.current.titles) return;
      inFlightRef.current.titles = true;
      onWorkspaceChange((prev) => ({
        ...prev,
        titles: {
          ...prev.titles,
          status: 'generating',
          error: null,
          items: opts?.resetOutputs ? [] : prev.titles.items,
          selectedId: opts?.resetOutputs ? null : prev.titles.selectedId,
          regeneratingItemId: opts?.resetOutputs ? null : prev.titles.regeneratingItemId
        }
      }));

      try {
        const items = await generationService.generateTitles(project);
        onWorkspaceChange((prev) => ({
          ...prev,
          titles: {
            ...prev.titles,
            status: 'completed',
            error: null,
            items,
            selectedId: items[0]?.id ?? null,
            lastUpdatedAt: new Date().toISOString()
          }
        }));
        if (!opts?.silent) showToast('Title ideas regenerated');
      } catch (err) {
        onWorkspaceChange((prev) => ({
          ...prev,
          titles: {
            ...prev.titles,
            status: 'error',
            error: err instanceof Error ? err.message : 'Title generation failed.'
          }
        }));
      } finally {
        inFlightRef.current.titles = false;
      }
    },
    [generationService, onWorkspaceChange, project, showToast]
  );

  const handleRegenerateTitleItem = useCallback(
    async (titleId: string, index: number) => {
      if (!project) return;
      onWorkspaceChange((prev) => ({
        ...prev,
        titles: { ...prev.titles, regeneratingItemId: titleId }
      }));
      try {
        const nextItem = await generationService.regenerateTitle(project, index);
        onWorkspaceChange((prev) => ({
          ...prev,
          titles: {
            ...prev.titles,
            regeneratingItemId: null,
            items: prev.titles.items.map((item) =>
              item.id === titleId ? { ...nextItem, id: titleId } : item
            ),
            lastUpdatedAt: new Date().toISOString()
          }
        }));
        showToast(`Title ${index + 1} regenerated`);
      } catch (err) {
        onWorkspaceChange((prev) => ({
          ...prev,
          titles: { ...prev.titles, regeneratingItemId: null }
        }));
        showToast(
          err instanceof Error ? err.message : 'Could not regenerate title'
        );
      }
    },
    [generationService, onWorkspaceChange, project, showToast]
  );

  const handleSelectTitle = useCallback(
    (titleId: string) => {
      onWorkspaceChange((prev) => ({
        ...prev,
        titles: { ...prev.titles, selectedId: titleId }
      }));
      showToast('Title updated in preview');
    },
    [onWorkspaceChange, showToast]
  );

  const handleUpdateTitleText = useCallback(
    (titleId: string, text: string) => {
      onWorkspaceChange((prev) => ({
        ...prev,
        titles: {
          ...prev.titles,
          items: prev.titles.items.map((item) =>
            item.id === titleId ? { ...item, text, isPlaceholder: false } : item
          ),
          lastUpdatedAt: new Date().toISOString()
        }
      }));
    },
    [onWorkspaceChange]
  );

  const handleGenerateDescription = useCallback(
    async (opts?: { silent?: boolean; resetOutputs?: boolean }) => {
      if (!project || inFlightRef.current.description) return;
      inFlightRef.current.description = true;
      onWorkspaceChange((prev) => ({
        ...prev,
        description: {
          ...prev.description,
          status: 'generating',
          error: null,
          value: opts?.resetOutputs ? '' : prev.description.value,
          isPlaceholder: opts?.resetOutputs ? false : prev.description.isPlaceholder
        }
      }));
      try {
        const value = await generationService.generateDescription(project);
        onWorkspaceChange((prev) => ({
          ...prev,
          description: {
            status: 'completed',
            error: null,
            value,
            isPlaceholder: generationService.isPlaceholderMode,
            lastUpdatedAt: new Date().toISOString()
          }
        }));
        if (!opts?.silent) showToast('Description regenerated');
      } catch (err) {
        onWorkspaceChange((prev) => ({
          ...prev,
          description: {
            ...prev.description,
            status: 'error',
            error: err instanceof Error ? err.message : 'Description generation failed.'
          }
        }));
      } finally {
        inFlightRef.current.description = false;
      }
    },
    [generationService, onWorkspaceChange, project, showToast]
  );

  const handleUpdateDescription = useCallback(
    (value: string) => {
      onWorkspaceChange((prev) => ({
        ...prev,
        description: {
          ...prev.description,
          value,
          status: value.trim() ? 'completed' : 'idle',
          isPlaceholder: false,
          lastUpdatedAt: new Date().toISOString()
        }
      }));
    },
    [onWorkspaceChange]
  );

  const handleGenerateHashtags = useCallback(
    async (opts?: { silent?: boolean; resetOutputs?: boolean }) => {
      if (!project || inFlightRef.current.hashtags) return;
      inFlightRef.current.hashtags = true;
      onWorkspaceChange((prev) => ({
        ...prev,
        hashtags: {
          ...prev.hashtags,
          status: 'generating',
          error: null,
          value: opts?.resetOutputs ? '' : prev.hashtags.value,
          isPlaceholder: opts?.resetOutputs ? false : prev.hashtags.isPlaceholder
        }
      }));
      try {
        const value = await generationService.generateHashtags(project);
        onWorkspaceChange((prev) => ({
          ...prev,
          hashtags: {
            status: 'completed',
            error: null,
            value,
            isPlaceholder: generationService.isPlaceholderMode,
            lastUpdatedAt: new Date().toISOString()
          }
        }));
        if (!opts?.silent) showToast('Hashtags regenerated');
      } catch (err) {
        onWorkspaceChange((prev) => ({
          ...prev,
          hashtags: {
            ...prev.hashtags,
            status: 'error',
            error: err instanceof Error ? err.message : 'Hashtags generation failed.'
          }
        }));
      } finally {
        inFlightRef.current.hashtags = false;
      }
    },
    [generationService, onWorkspaceChange, project, showToast]
  );

  const handleUpdateHashtags = useCallback(
    (value: string) => {
      onWorkspaceChange((prev) => ({
        ...prev,
        hashtags: {
          ...prev.hashtags,
          value,
          status: value.trim() ? 'completed' : 'idle',
          isPlaceholder: false,
          lastUpdatedAt: new Date().toISOString()
        }
      }));
    },
    [onWorkspaceChange]
  );

  // Automatic independent generation on project entry or whenever brief inputs change.
  // Saved projects and unchanged Edit Inputs round-trips preserve existing outputs.
  const currentBriefKey = project ? buildBriefSignature(project.brief) : null;

  useEffect(() => {
    if (!project || !currentBriefKey) return;
    if (lastGeneratedBriefKey === currentBriefKey) return;
    if (autoStartedSignatureRef.current === currentBriefKey) return;

    const isBriefChange = lastGeneratedBriefKey !== null;

    const timer = window.setTimeout(() => {
      if (autoStartedSignatureRef.current === currentBriefKey) return;
      autoStartedSignatureRef.current = currentBriefKey;
      onGeneratedBriefKeyChange(currentBriefKey);
      void handleGenerateCover({ silent: true, resetOutputs: isBriefChange });
      void handleGenerateTitles({ silent: true, resetOutputs: isBriefChange });
      void handleGenerateDescription({ silent: true, resetOutputs: isBriefChange });
      void handleGenerateHashtags({ silent: true, resetOutputs: isBriefChange });
      if (isBriefChange) {
        showToast('Brief updated — regenerating outputs');
      }
    }, 0);

    return () => window.clearTimeout(timer);
  }, [
    project,
    currentBriefKey,
    lastGeneratedBriefKey,
    onGeneratedBriefKeyChange,
    handleGenerateCover,
    handleGenerateTitles,
    handleGenerateDescription,
    handleGenerateHashtags,
    showToast
  ]);

  if (!project) {
    return (
      <main className="studio-empty" aria-label="MuseLab Studio empty state">
        <GlobalNav
          activeRoute="studio"
          onNavigateLanding={onNavigateLanding}
          onNavigateIdeaMachine={onBackToIdeaMachine}
          onNavigateSavedProjects={onNavigateSavedProjects}
          onNavigateProfile={onNavigateProfile}
          onStartNewProject={onStartNewProject}
        />

        <section className="studio-empty__body">
          <p className="studio-empty__eyebrow">MuseLab Studio</p>
          <h1 className="studio-empty__title">Start from the Idea Machine.</h1>
          <p className="studio-empty__copy">
            Studio transforms your completed project brief and uploaded media into a
            connected promotional package. Complete your project inputs first.
          </p>
          <button
            type="button"
            className="studio-empty__cta"
            onClick={onBackToIdeaMachine}
          >
            Go to Idea Machine
          </button>
        </section>
      </main>
    );
  }

  return (
    <div className="studio-shell" aria-label="MuseLab Studio workspace">
      <GlobalNav
        activeRoute="studio"
        contextLabel={project.brief.projectName}
        onNavigateLanding={onNavigateLanding}
        onNavigateIdeaMachine={onBackToIdeaMachine}
        onNavigateSavedProjects={onNavigateSavedProjects}
        onNavigateProfile={onNavigateProfile}
        onStartNewProject={onStartNewProject}
        contextualAction={
          <button
            type="button"
            className="studio-header__save"
            disabled={isSavingProject}
            onClick={() => void handleSaveWithFeedback()}
          >
            {isSavingProject
              ? 'Saving…'
              : savedProjectId
                ? 'Update Project'
                : 'Save Project'}
          </button>
        }
      />

      <main className="studio-stage-main">
        {/* Living Creative Pipeline connected strictly to real API states */}
        <GenerationFlowCanvas
          project={project}
          workspace={workspace}
          onRetryModule={(moduleId) => {
            if (moduleId === 'cover') void handleGenerateCover();
            else if (moduleId === 'titles') void handleGenerateTitles();
            else if (moduleId === 'description') void handleGenerateDescription();
            else if (moduleId === 'hashtags') void handleGenerateHashtags();
          }}
          onJumpToCoverControls={handleJumpToCoverControls}
          onOpenBriefDrawer={() => setIsBriefDrawerOpen(true)}
        />

        {/* Signature centerpiece: Square album sleeve + emerging CD */}
        <ReleaseCdStage
          project={project}
          workspace={workspace}
          onJumpToCoverControls={handleJumpToCoverControls}
        />

        {/* Contextual Project Brief & Media entry point inside workspace */}
        <div className="studio-brief-bar">
          <button
            ref={briefTriggerRef}
            type="button"
            className="studio-header__drawer-btn"
            aria-expanded={isBriefDrawerOpen}
            aria-controls="studio-brief-drawer"
            onClick={() => setIsBriefDrawerOpen((prev) => !prev)}
          >
            Edit Brief &amp; Media
          </button>
        </div>

        {/* Phase 3 unified editorial release metadata replacing the old 3-column dashboard */}
        <div ref={workflowSectionRef} className="studio-workflow-anchor">
          <ReleaseMetadata
            project={project}
            workspace={workspace}
            savedProjectId={savedProjectId}
            isSavingProject={isSavingProject}
            isPlaceholderMode={generationService.isPlaceholderMode}
            onSaveProject={handleSaveWithFeedback}
            onSelectModule={handleSelectModule}
            onGenerateCover={(count) => void handleGenerateCover({ count })}
            onSelectCover={handleSelectCover}
            onUploadCustomCover={handleUploadCustomCover}
            onRemoveCustomCover={handleRemoveCustomCover}
            onCaptureVideoFrame={handleCaptureVideoFrame}
            onRemoveVideoFrame={handleRemoveVideoFrame}
            onGenerateTitles={() => void handleGenerateTitles()}
            onRegenerateTitleItem={(id, idx) => void handleRegenerateTitleItem(id, idx)}
            onSelectTitle={handleSelectTitle}
            onUpdateTitleText={handleUpdateTitleText}
            onGenerateDescription={() => void handleGenerateDescription()}
            onUpdateDescription={handleUpdateDescription}
            onGenerateHashtags={() => void handleGenerateHashtags()}
            onUpdateHashtags={handleUpdateHashtags}
            onCopyText={(label, text) => void handleCopyText(label, text)}
          />
        </div>
      </main>

      {/* Accessible slide-over Brief & Media drawer */}
      {isBriefDrawerOpen && (
        <div
          className="studio-drawer-backdrop"
          onClick={closeBriefDrawer}
        >
          <aside
            id="studio-brief-drawer"
            ref={drawerRef}
            role="dialog"
            aria-modal="true"
            aria-label="Brief and Media"
            className="studio-drawer"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="studio-drawer__bar">
              <span className="studio-drawer__title">Brief &amp; Media</span>
              <button
                type="button"
                className="studio-drawer__close"
                aria-label="Close Brief and Media drawer"
                onClick={closeBriefDrawer}
              >
                Close
              </button>
            </div>
            <div className="studio-drawer__body">
              <ProjectAssetsSidebar
                project={project}
                onEditInputs={() => {
                  setIsBriefDrawerOpen(false);
                  onBackToIdeaMachine();
                }}
              />
            </div>
          </aside>
        </div>
      )}

      {toast && (
        <div className="studio-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}

export default StudioPage;
