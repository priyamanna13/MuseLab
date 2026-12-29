import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import OpeningLoader from './components/OpeningLoader/OpeningLoader';

const LandingPage = lazy(() => import('./pages/LandingPage'));
const IdeaMachinePage = lazy(() => import('./pages/IdeaMachinePage'));
const StudioPage = lazy(() => import('./pages/StudioPage'));
const SavedProjectsPage = lazy(() => import('./pages/SavedProjectsPage'));
const ProfilePage = lazy(() => import('./pages/ProfilePage'));
import {
  AUDIENCE_OPTIONS,
  CREATIVE_DIRECTION_OPTIONS,
  GENRES_BY_CATEGORY,
  MOOD_OPTIONS,
  OTHER_DIRECTION_ID
} from './data/ideaMachineConfig';
import { CUSTOM_AUDIENCE_ID } from './components/IdeaMachine/AudienceSelector';
import { CUSTOM_GENRE_ID } from './components/IdeaMachine/GenreSelector';
import { CUSTOM_MOOD_ID } from './components/IdeaMachine/MoodSelector';
import { localMediaUploadService } from './services/mediaUploadService';
import {
  createSavedProjectRecord,
  hydrateSavedProject,
  indexedDbSavedProjectsRepository
} from './services/savedProjectsService';
import type {
  IdeaMachineFormState,
  MediaAssetReference,
  SubmittedProjectBrief
} from './types/ideaMachine';
import {
  buildBriefSignature,
  type StudioProjectContext,
  type StudioWorkspaceState
} from './types/studio';

const LOADER_SESSION_KEY = 'muselab:opening-loader-seen';

const INITIAL_FORM_STATE: IdeaMachineFormState = {
  category: null,
  mediaAsset: null,
  projectName: '',
  creativeBrief: '',
  genre: null,
  genres: [],
  customGenre: '',
  mood: null,
  customMood: '',
  targetAudience: null,
  customAudience: '',
  creativeDirections: [],
  otherDirection: '',
  customInstructions: ''
};

function createInitialStudioWorkspace(): StudioWorkspaceState {
  return {
    selectedModule: 'cover',
    cover: {
      status: 'idle',
      error: null,
      variations: [],
      videoFrames: [],
      customUpload: null,
      selectedId: null,
      lastUpdatedAt: null
    },
    titles: {
      status: 'idle',
      error: null,
      items: [],
      selectedId: null,
      regeneratingItemId: null,
      lastUpdatedAt: null
    },
    description: {
      status: 'idle',
      error: null,
      value: '',
      isPlaceholder: false,
      lastUpdatedAt: null
    },
    hashtags: {
      status: 'idle',
      error: null,
      value: '',
      isPlaceholder: false,
      lastUpdatedAt: null
    }
  };
}

function briefToFormState(
  brief: SubmittedProjectBrief,
  mediaAsset: MediaAssetReference | null
): IdeaMachineFormState {
  const genreOptions = GENRES_BY_CATEGORY[brief.category];
  const rawGenreParts = brief.genre
    .split(',')
    .map((g) => g.trim())
    .filter(Boolean);
  const matchedGenreIds: string[] = [];
  const unmatchedGenres: string[] = [];
  for (const part of rawGenreParts) {
    const found = genreOptions.find(
      (g) => g.label.toLowerCase() === part.toLowerCase()
    );
    if (found) matchedGenreIds.push(found.id);
    else unmatchedGenres.push(part);
  }
  const hasCustomGenre = unmatchedGenres.length > 0;
  const genres = hasCustomGenre
    ? [...matchedGenreIds, CUSTOM_GENRE_ID]
    : matchedGenreIds;

  const moodMatch = MOOD_OPTIONS.find(
    (m) => m.label.toLowerCase() === brief.mood.toLowerCase()
  );
  const isCustomMood = !moodMatch && brief.mood.trim().length > 0;

  const audienceMatch = AUDIENCE_OPTIONS.find(
    (a) => a.label.toLowerCase() === brief.targetAudience.toLowerCase()
  );

  const directionIds = brief.creativeDirections.map((label) => {
    if (label.startsWith('Other:')) return OTHER_DIRECTION_ID;
    return (
      CREATIVE_DIRECTION_OPTIONS.find(
        (d) => d.label.toLowerCase() === label.toLowerCase()
      )?.id ?? OTHER_DIRECTION_ID
    );
  });

  return {
    category: brief.category,
    mediaAsset,
    projectName: brief.projectName,
    creativeBrief: brief.creativeBrief,
    genre: matchedGenreIds[0] ?? null,
    genres,
    customGenre: unmatchedGenres.join(', '),
    mood: moodMatch?.id ?? (isCustomMood ? CUSTOM_MOOD_ID : null),
    customMood: isCustomMood ? brief.mood.trim() : '',
    targetAudience: brief.isCustomAudience
      ? CUSTOM_AUDIENCE_ID
      : audienceMatch?.id ?? CUSTOM_AUDIENCE_ID,
    customAudience:
      brief.isCustomAudience || !audienceMatch ? brief.targetAudience : '',
    creativeDirections: Array.from(new Set(directionIds)),
    otherDirection: brief.otherDirection,
    customInstructions: brief.customInstructions
  };
}

function hasSeenLoaderThisSession(): boolean {
  try {
    return window.sessionStorage.getItem(LOADER_SESSION_KEY) === '1';
  } catch {
    return false;
  }
}

function markLoaderSeenThisSession(): void {
  try {
    window.sessionStorage.setItem(LOADER_SESSION_KEY, '1');
  } catch {
    // Ignore storage errors in restricted browsing contexts
  }
}

function buildWorkspaceSnapshot(
  project: StudioProjectContext | null,
  workspace: StudioWorkspaceState
): string | null {
  if (!project) return null;
  return JSON.stringify({
    brief: buildBriefSignature(project.brief),
    coverSelectedId: workspace.cover.selectedId,
    coverVarCount: workspace.cover.variations.length,
    coverVarIds: workspace.cover.variations.map((v) => v.id),
    coverFrameCount: workspace.cover.videoFrames.length,
    customUploadId: workspace.cover.customUpload?.id ?? null,
    titleSelectedId: workspace.titles.selectedId,
    titles: workspace.titles.items.map((t) => ({ id: t.id, text: t.text })),
    description: workspace.description.value,
    hashtags: workspace.hashtags.value
  });
}

function hasDraftIdeaInput(form: IdeaMachineFormState): boolean {
  return (
    form.category !== null ||
    form.mediaAsset !== null ||
    form.projectName.trim().length > 0 ||
    form.creativeBrief.trim().length > 0 ||
    form.genres.length > 0 ||
    form.customGenre.trim().length > 0 ||
    form.mood !== null ||
    form.customMood.trim().length > 0 ||
    form.targetAudience !== null ||
    form.customAudience.trim().length > 0 ||
    form.creativeDirections.length > 0 ||
    form.otherDirection.trim().length > 0 ||
    form.customInstructions.trim().length > 0
  );
}

export function App() {
  const [pathname, setPathname] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [showLoader, setShowLoader] = useState(
    () =>
      !hasSeenLoaderThisSession() &&
      window.location.pathname !== '/studio' &&
      window.location.pathname !== '/studio/workspace' &&
      window.location.pathname !== '/saved' &&
      window.location.pathname !== '/profile'
  );
  const [previousPath, setPreviousPath] = useState<string>('/');

  // Shared project state persisted across Idea Machine <-> Studio <-> Saved Projects
  const [ideaForm, setIdeaForm] = useState<IdeaMachineFormState>(INITIAL_FORM_STATE);
  const [unlockedStep, setUnlockedStep] = useState<number>(1);
  const [studioProject, setStudioProject] = useState<StudioProjectContext | null>(null);
  const [studioWorkspace, setStudioWorkspace] = useState<StudioWorkspaceState>(
    createInitialStudioWorkspace
  );
  const [savedProjectId, setSavedProjectId] = useState<string | null>(null);
  const [savedProjectCreatedAt, setSavedProjectCreatedAt] = useState<string | null>(
    null
  );
  const [lastGeneratedBriefKey, setLastGeneratedBriefKey] = useState<string | null>(
    null
  );
  const [isSavingProject, setIsSavingProject] = useState(false);

  const latestMediaRef = useRef<MediaAssetReference | null>(null);
  const latestCustomCoverUrlRef = useRef<string | null>(null);
  const lastSavedSnapshotRef = useRef<string | null>(null);

  useEffect(() => {
    latestMediaRef.current = ideaForm.mediaAsset;
  }, [ideaForm.mediaAsset]);

  useEffect(() => {
    latestCustomCoverUrlRef.current =
      studioWorkspace.cover.customUpload?.imageUrl ?? null;
  }, [studioWorkspace.cover.customUpload?.imageUrl]);

  // Clean up object URLs only when the whole app unmounts
  useEffect(() => {
    return () => {
      if (latestMediaRef.current) {
        localMediaUploadService.release(latestMediaRef.current);
      }
      if (latestCustomCoverUrlRef.current) {
        URL.revokeObjectURL(latestCustomCoverUrlRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextPath: string) => {
    const currentPath = window.location.pathname;
    if (currentPath !== nextPath) {
      if (currentPath !== '/profile') {
        setPreviousPath(currentPath);
      }
      window.history.pushState({}, '', nextPath);
      setPathname(nextPath);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const handleLoaderComplete = useCallback(() => {
    markLoaderSeenThisSession();
    setShowLoader(false);
  }, []);

  const hasUnsavedWork = useCallback(() => {
    if (studioProject) {
      if (!savedProjectId) return true;
      const currentSnapshot = buildWorkspaceSnapshot(studioProject, studioWorkspace);
      return currentSnapshot !== lastSavedSnapshotRef.current;
    }
    return hasDraftIdeaInput(ideaForm);
  }, [ideaForm, savedProjectId, studioProject, studioWorkspace]);

  const handleStartNewProject = useCallback(() => {
    if (hasUnsavedWork()) {
      const confirmed = window.confirm(
        'Start a new project? Unsaved changes to your current project will be discarded.'
      );
      if (!confirmed) return;
    }
    if (latestMediaRef.current) {
      localMediaUploadService.release(latestMediaRef.current);
      latestMediaRef.current = null;
    }
    if (latestCustomCoverUrlRef.current) {
      URL.revokeObjectURL(latestCustomCoverUrlRef.current);
      latestCustomCoverUrlRef.current = null;
    }
    lastSavedSnapshotRef.current = null;
    setIdeaForm(INITIAL_FORM_STATE);
    setUnlockedStep(1);
    setStudioProject(null);
    setStudioWorkspace(createInitialStudioWorkspace());
    setSavedProjectId(null);
    setSavedProjectCreatedAt(null);
    setLastGeneratedBriefKey(null);
    navigate('/studio');
  }, [hasUnsavedWork, navigate]);

  const handleEnterStudio = useCallback(
    (brief: SubmittedProjectBrief, mediaAsset: MediaAssetReference | null) => {
      setStudioProject({ brief, mediaAsset });
      navigate('/studio/workspace');
    },
    [navigate]
  );

  const handleSaveProject = useCallback(async () => {
    if (!studioProject) return;
    setIsSavingProject(true);
    try {
      const record = await createSavedProjectRecord({
        existingId: savedProjectId,
        existingCreatedAt: savedProjectCreatedAt,
        brief: studioProject.brief,
        mediaAsset: studioProject.mediaAsset,
        workspace: studioWorkspace
      });
      await indexedDbSavedProjectsRepository.saveRecord(record);
      lastSavedSnapshotRef.current = buildWorkspaceSnapshot(
        studioProject,
        studioWorkspace
      );
      setSavedProjectId(record.id);
      setSavedProjectCreatedAt(record.createdAt);
    } finally {
      setIsSavingProject(false);
    }
  }, [savedProjectCreatedAt, savedProjectId, studioProject, studioWorkspace]);

  const handleOpenSavedProject = useCallback(
    async (projectId: string) => {
      const record = await indexedDbSavedProjectsRepository.getRecord(projectId);
      if (!record) {
        throw new Error('This saved project could not be found.');
      }

      const hydrated = hydrateSavedProject(record);
      if (latestMediaRef.current && latestMediaRef.current !== hydrated.mediaAsset) {
        localMediaUploadService.release(latestMediaRef.current);
      }
      if (
        latestCustomCoverUrlRef.current &&
        latestCustomCoverUrlRef.current !== hydrated.workspace.cover.customUpload?.imageUrl
      ) {
        URL.revokeObjectURL(latestCustomCoverUrlRef.current);
      }
      lastSavedSnapshotRef.current = buildWorkspaceSnapshot(
        hydrated.project,
        hydrated.workspace
      );
      setStudioProject(hydrated.project);
      setStudioWorkspace(hydrated.workspace);
      setSavedProjectId(hydrated.id);
      setSavedProjectCreatedAt(hydrated.createdAt);
      setLastGeneratedBriefKey(buildBriefSignature(hydrated.project.brief));
      setIdeaForm(briefToFormState(hydrated.project.brief, hydrated.mediaAsset));
      setUnlockedStep(9);
      navigate('/studio/workspace');
    },
    [navigate]
  );

  const isProfile = pathname === '/profile';
  const isSavedGallery = pathname === '/saved';
  const isWorkspace = pathname === '/studio/workspace';
  const isIdeaMachine = pathname === '/studio';

  const profileReturnTarget = previousPath === '/profile' ? '/' : previousPath;
  const profileReturnLabel =
    profileReturnTarget === '/studio/workspace'
      ? 'Back to Studio'
      : profileReturnTarget === '/studio'
        ? 'Back to Idea Machine'
        : profileReturnTarget === '/saved'
          ? 'Back to Saved Projects'
          : 'Back to Home';

  const handleNavigateStudioWorkspace = studioProject
    ? () => navigate('/studio/workspace')
    : undefined;

  return (
    <>
      <Suspense
        fallback={
          <div
            aria-busy="true"
            style={{ minHeight: '100dvh', width: '100%', background: '#080808' }}
          />
        }
      >
        {isProfile ? (
          <ProfilePage
            returnLabel={profileReturnLabel}
            onReturn={() => navigate(profileReturnTarget)}
            onNavigateLanding={() => navigate('/')}
            onNavigateIdeaMachine={() => navigate('/studio')}
            onNavigateStudioWorkspace={handleNavigateStudioWorkspace}
            onNavigateSavedProjects={() => navigate('/saved')}
            onStartNewProject={handleStartNewProject}
          />
        ) : isSavedGallery ? (
          <SavedProjectsPage
            onNavigateLanding={() => navigate('/')}
            onNavigateIdeaMachine={handleStartNewProject}
            onOpenProject={handleOpenSavedProject}
          />
        ) : isWorkspace ? (
          <StudioPage
            project={studioProject}
            workspace={studioWorkspace}
            savedProjectId={savedProjectId}
            lastGeneratedBriefKey={lastGeneratedBriefKey}
            onGeneratedBriefKeyChange={setLastGeneratedBriefKey}
            isSavingProject={isSavingProject}
            onSaveProject={handleSaveProject}
            onWorkspaceChange={setStudioWorkspace}
            onNavigateLanding={() => navigate('/')}
            onNavigateSavedProjects={() => navigate('/saved')}
            onNavigateProfile={() => navigate('/profile')}
            onBackToIdeaMachine={() => navigate('/studio')}
            onStartNewProject={handleStartNewProject}
          />
        ) : isIdeaMachine ? (
          <IdeaMachinePage
            form={ideaForm}
            onFormChange={setIdeaForm}
            unlockedStep={unlockedStep}
            onUnlockedStepChange={setUnlockedStep}
            existingBrief={studioProject?.brief ?? null}
            onNavigateLanding={() => navigate('/')}
            onNavigateStudioWorkspace={handleNavigateStudioWorkspace}
            onNavigateSavedProjects={() => navigate('/saved')}
            onNavigateProfile={() => navigate('/profile')}
            onStartNewProject={handleStartNewProject}
            onEnterStudio={handleEnterStudio}
          />
        ) : (
          <LandingPage
            onStartCreating={() => navigate('/studio')}
            onNavigateStudioWorkspace={handleNavigateStudioWorkspace}
            onNavigateSavedProjects={() => navigate('/saved')}
            onNavigateProfile={() => navigate('/profile')}
            onStartNewProject={handleStartNewProject}
          />
        )}
      </Suspense>
      {showLoader && <OpeningLoader onComplete={handleLoaderComplete} />}
    </>
  );
}

export default App;
