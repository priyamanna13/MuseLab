import { useCallback, useEffect, useRef, useState } from 'react';
import MuseLabLogo from '../components/MuseLabLogo/MuseLabLogo';
import ProjectAssetsSidebar from '../components/Studio/ProjectAssetsSidebar';
import StudioWorkflowCanvas from '../components/Studio/StudioWorkflowCanvas';
import {
  extractVideoFrame,
  placeholderStudioGenerationService,
  type StudioGenerationService
} from '../services/studioGenerationService';
import type {
  CoverVariation,
  StudioModuleId,
  StudioProjectContext,
  StudioWorkspaceState
} from '../types/studio';
import { COVER_FORMAT_COPY } from '../types/studio';
import './StudioPage.css';

export interface StudioPageProps {
  project: StudioProjectContext | null;
  workspace: StudioWorkspaceState;
  savedProjectId: string | null;
  isSavingProject: boolean;
  onSaveProject: () => Promise<void>;
  onWorkspaceChange: React.Dispatch<React.SetStateAction<StudioWorkspaceState>>;
  onNavigateLanding: () => void;
  onNavigateSavedProjects: () => void;
  onBackToIdeaMachine: () => void;
  generationService?: StudioGenerationService;
}

export function StudioPage({
  project,
  workspace,
  savedProjectId,
  isSavingProject,
  onSaveProject,
  onWorkspaceChange,
  onNavigateLanding,
  onNavigateSavedProjects,
  onBackToIdeaMachine,
  generationService = placeholderStudioGenerationService
}: StudioPageProps) {
  const [toast, setToast] = useState<string | null>(null);
  const [mobilePanel, setMobilePanel] = useState<'pipeline' | 'assets'>('pipeline');
  const toastTimerRef = useRef<number | null>(null);
  const autoStartedSignatureRef = useRef<string | null>(null);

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
    async (opts?: { silent?: boolean }) => {
      if (!project) return;
      onWorkspaceChange((prev) => ({
        ...prev,
        cover: { ...prev.cover, status: 'generating', error: null }
      }));

      try {
        const variations = await generationService.generateCoverVariations(project);
        onWorkspaceChange((prev) => {
          // Do NOT force a generated variation to become the final cover.
          // Preserve explicit user selection (custom upload / video frame / prior pick) if still present.
          const stillValid =
            prev.cover.selectedId &&
            (prev.cover.customUpload?.id === prev.cover.selectedId ||
              prev.cover.videoFrames.some((f) => f.id === prev.cover.selectedId));
          return {
            ...prev,
            cover: {
              ...prev.cover,
              status: 'completed',
              error: null,
              variations,
              selectedId: stillValid ? prev.cover.selectedId : null,
              lastUpdatedAt: new Date().toISOString()
            }
          };
        });
        if (!opts?.silent) showToast('Cover variations updated');
      } catch (err) {
        onWorkspaceChange((prev) => ({
          ...prev,
          cover: {
            ...prev.cover,
            status: 'error',
            error: err instanceof Error ? err.message : 'Cover generation failed.'
          }
        }));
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
    async (opts?: { silent?: boolean }) => {
      if (!project) return;
      onWorkspaceChange((prev) => ({
        ...prev,
        titles: { ...prev.titles, status: 'generating', error: null }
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
      } catch {
        onWorkspaceChange((prev) => ({
          ...prev,
          titles: { ...prev.titles, regeneratingItemId: null }
        }));
        showToast('Could not regenerate title');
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
    async (opts?: { silent?: boolean }) => {
      if (!project) return;
      onWorkspaceChange((prev) => ({
        ...prev,
        description: { ...prev.description, status: 'generating', error: null }
      }));
      try {
        const value = await generationService.generateDescription(project);
        onWorkspaceChange((prev) => ({
          ...prev,
          description: {
            status: 'completed',
            error: null,
            value,
            isPlaceholder: true,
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
    async (opts?: { silent?: boolean }) => {
      if (!project) return;
      onWorkspaceChange((prev) => ({
        ...prev,
        hashtags: { ...prev.hashtags, status: 'generating', error: null }
      }));
      try {
        const value = await generationService.generateHashtags(project);
        onWorkspaceChange((prev) => ({
          ...prev,
          hashtags: {
            status: 'completed',
            error: null,
            value,
            isPlaceholder: true,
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

  // Automatic independent generation on project entry (deduplicated per project submission)
  const projectSignature = project
    ? `${project.brief.submittedAt}::${project.brief.projectName}::${project.brief.category}`
    : null;

  useEffect(() => {
    if (!project || !projectSignature) return;
    if (autoStartedSignatureRef.current === projectSignature) return;

    const alreadyInitialized =
      workspace.cover.variations.length > 0 ||
      workspace.titles.items.length > 0 ||
      workspace.description.value.length > 0 ||
      workspace.hashtags.value.length > 0;

    // Avoid re-running if returning to an already-populated Studio session for the same brief
    if (alreadyInitialized) {
      autoStartedSignatureRef.current = projectSignature;
      return;
    }

    const timer = window.setTimeout(() => {
      if (autoStartedSignatureRef.current === projectSignature) return;
      autoStartedSignatureRef.current = projectSignature;
      void handleGenerateCover({ silent: true });
      void handleGenerateTitles({ silent: true });
      void handleGenerateDescription({ silent: true });
      void handleGenerateHashtags({ silent: true });
    }, 0);

    return () => window.clearTimeout(timer);
  }, [
    project,
    projectSignature,
    workspace.cover.variations.length,
    workspace.titles.items.length,
    workspace.description.value.length,
    workspace.hashtags.value.length,
    handleGenerateCover,
    handleGenerateTitles,
    handleGenerateDescription,
    handleGenerateHashtags
  ]);

  if (!project) {
    return (
      <main className="studio-empty" aria-label="MuseLab Studio empty state">
        <header className="studio-header">
          <button
            type="button"
            className="studio-header__logo-btn"
            onClick={onNavigateLanding}
            aria-label="Return to MuseLab landing page"
          >
            <MuseLabLogo className="studio-header__logo" />
          </button>
          <span className="studio-header__badge">Studio</span>
        </header>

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
      <header className="studio-header">
        <div className="studio-header__left">
          <button
            type="button"
            className="studio-header__logo-btn"
            onClick={onNavigateLanding}
            aria-label="Return to MuseLab landing page"
          >
            <MuseLabLogo className="studio-header__logo" />
          </button>
          <span className="studio-header__divider" aria-hidden="true">/</span>
          <span className="studio-header__project" title={project.brief.projectName}>
            {project.brief.projectName}
          </span>
        </div>

        <div className="studio-header__right">
          <button
            type="button"
            className="studio-header__back"
            onClick={onBackToIdeaMachine}
          >
            ← Idea Machine
          </button>
          <button
            type="button"
            className="studio-header__back"
            onClick={onNavigateSavedProjects}
          >
            Saved Projects
          </button>
          <button
            type="button"
            className="studio-header__save"
            disabled={isSavingProject}
            onClick={async () => {
              const isUpdate = Boolean(savedProjectId);
              try {
                await onSaveProject();
                showToast(isUpdate ? 'Project updated' : 'Project saved');
              } catch {
                showToast('Could not save project');
              }
            }}
          >
            {isSavingProject
              ? 'Saving…'
              : savedProjectId
                ? 'Update Project'
                : 'Save Project'}
          </button>
          <span className="studio-header__badge">Studio</span>
        </div>
      </header>

      {/* Mobile / tablet view switcher */}
      <nav className="studio-mobile-nav" aria-label="Workspace panels">
        <button
          type="button"
          className={mobilePanel === 'assets' ? 'is-active' : ''}
          onClick={() => setMobilePanel('assets')}
        >
          Project Assets
        </button>
        <button
          type="button"
          className={mobilePanel === 'pipeline' ? 'is-active' : ''}
          onClick={() => setMobilePanel('pipeline')}
        >
          Pipeline &amp; Preview
        </button>
      </nav>

      <main className={`studio-layout view-${mobilePanel}`}>
        <div className="studio-layout__sidebar">
          <ProjectAssetsSidebar
            project={project}
            onEditInputs={onBackToIdeaMachine}
          />
        </div>

        <div className="studio-layout__pipeline">
          <StudioWorkflowCanvas
            project={project}
            workspace={workspace}
            isPlaceholderMode={generationService.isPlaceholderMode}
            onSelectModule={handleSelectModule}
            onGenerateCover={() => void handleGenerateCover()}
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

      {toast && (
        <div className="studio-toast" role="status" aria-live="polite">
          {toast}
        </div>
      )}
    </div>
  );
}

export default StudioPage;
