import { useCallback, useEffect, useRef, useState } from 'react';
import OpeningLoader from './components/OpeningLoader/OpeningLoader';
import LandingPage from './pages/LandingPage';
import IdeaMachinePage from './pages/IdeaMachinePage';
import StudioPage from './pages/StudioPage';
import SavedProjectsPage from './pages/SavedProjectsPage';
import {
  AUDIENCE_OPTIONS,
  CREATIVE_DIRECTION_OPTIONS,
  GENRES_BY_CATEGORY,
  MOOD_OPTIONS,
  OTHER_DIRECTION_ID
} from './data/ideaMachineConfig';
import { CUSTOM_AUDIENCE_ID } from './components/IdeaMachine/AudienceSelector';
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
import type { StudioProjectContext, StudioWorkspaceState } from './types/studio';

const LOADER_SESSION_KEY = 'muselab:opening-loader-seen';

const INITIAL_FORM_STATE: IdeaMachineFormState = {
  category: null,
  mediaAsset: null,
  projectName: '',
  creativeBrief: '',
  genre: null,
  mood: null,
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
  const genreId =
    GENRES_BY_CATEGORY[brief.category].find(
      (g) => g.label.toLowerCase() === brief.genre.toLowerCase()
    )?.id ?? null;

  const moodId =
    MOOD_OPTIONS.find(
      (m) => m.label.toLowerCase() === brief.mood.toLowerCase()
    )?.id ?? null;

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
    genre: genreId,
    mood: moodId,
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

export function App() {
  const [pathname, setPathname] = useState(() =>
    typeof window !== 'undefined' ? window.location.pathname : '/'
  );
  const [showLoader, setShowLoader] = useState(
    () =>
      !hasSeenLoaderThisSession() &&
      window.location.pathname !== '/studio' &&
      window.location.pathname !== '/studio/workspace' &&
      window.location.pathname !== '/saved'
  );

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
  const [isSavingProject, setIsSavingProject] = useState(false);

  const latestMediaRef = useRef<MediaAssetReference | null>(null);
  const latestCustomCoverUrlRef = useRef<string | null>(null);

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
    if (window.location.pathname !== nextPath) {
      window.history.pushState({}, '', nextPath);
      setPathname(nextPath);
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  const handleLoaderComplete = useCallback(() => {
    markLoaderSeenThisSession();
    setShowLoader(false);
  }, []);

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
      setStudioProject(hydrated.project);
      setStudioWorkspace(hydrated.workspace);
      setSavedProjectId(hydrated.id);
      setSavedProjectCreatedAt(hydrated.createdAt);
      setIdeaForm(briefToFormState(hydrated.project.brief, hydrated.mediaAsset));
      setUnlockedStep(9);
      navigate('/studio/workspace');
    },
    [navigate]
  );

  const isSavedGallery = pathname === '/saved';
  const isWorkspace = pathname === '/studio/workspace';
  const isIdeaMachine = pathname === '/studio';

  return (
    <>
      {isSavedGallery ? (
        <SavedProjectsPage
          onNavigateLanding={() => navigate('/')}
          onNavigateIdeaMachine={() => navigate('/studio')}
          onOpenProject={handleOpenSavedProject}
        />
      ) : isWorkspace ? (
        <StudioPage
          project={studioProject}
          workspace={studioWorkspace}
          savedProjectId={savedProjectId}
          isSavingProject={isSavingProject}
          onSaveProject={handleSaveProject}
          onWorkspaceChange={setStudioWorkspace}
          onNavigateLanding={() => navigate('/')}
          onNavigateSavedProjects={() => navigate('/saved')}
          onBackToIdeaMachine={() => navigate('/studio')}
        />
      ) : isIdeaMachine ? (
        <IdeaMachinePage
          form={ideaForm}
          onFormChange={setIdeaForm}
          unlockedStep={unlockedStep}
          onUnlockedStepChange={setUnlockedStep}
          existingBrief={studioProject?.brief ?? null}
          onNavigateLanding={() => navigate('/')}
          onNavigateSavedProjects={() => navigate('/saved')}
          onEnterStudio={handleEnterStudio}
        />
      ) : (
        <LandingPage onStartCreating={() => navigate('/studio')} />
      )}
      {showLoader && <OpeningLoader onComplete={handleLoaderComplete} />}
    </>
  );
}

export default App;
