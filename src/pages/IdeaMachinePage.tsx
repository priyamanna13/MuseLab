import { useCallback, useMemo, useState } from 'react';
import GlobalNav from '../components/GlobalNav/GlobalNav';
import CategorySelector from '../components/IdeaMachine/CategorySelector';
import MediaUpload from '../components/IdeaMachine/MediaUpload';
import ProjectNameInput from '../components/IdeaMachine/ProjectNameInput';
import CreativeBriefInput from '../components/IdeaMachine/CreativeBriefInput';
import GenreSelector, {
  CUSTOM_GENRE_ID
} from '../components/IdeaMachine/GenreSelector';
import MoodSelector, {
  CUSTOM_MOOD_ID
} from '../components/IdeaMachine/MoodSelector';
import AudienceSelector, {
  CUSTOM_AUDIENCE_ID
} from '../components/IdeaMachine/AudienceSelector';
import CreativeDirectionSelector from '../components/IdeaMachine/CreativeDirectionSelector';
import GenerateButton from '../components/IdeaMachine/GenerateButton';
import EditPencilButton from '../components/IdeaMachine/EditPencilButton';
import {
  AUDIENCE_OPTIONS,
  CATEGORY_OPTIONS,
  CREATIVE_DIRECTION_OPTIONS,
  GENRES_BY_CATEGORY,
  MOOD_OPTIONS,
  OTHER_DIRECTION_ID
} from '../data/ideaMachineConfig';
import { validateMediaFile } from '../services/mediaUploadService';
import type {
  BriefSectionId,
  IdeaMachineFormState,
  MediaAssetReference,
  ProjectCategory,
  SubmittedProjectBrief
} from '../types/ideaMachine';
import './IdeaMachinePage.css';

export interface IdeaMachinePageProps {
  form: IdeaMachineFormState;
  onFormChange: React.Dispatch<React.SetStateAction<IdeaMachineFormState>>;
  unlockedStep: number;
  onUnlockedStepChange: React.Dispatch<React.SetStateAction<number>>;
  existingBrief: SubmittedProjectBrief | null;
  onNavigateLanding: () => void;
  onNavigateStudioWorkspace?: () => void;
  onNavigateSavedProjects: () => void;
  onNavigateProfile?: () => void;
  onStartNewProject?: () => void;
  onEnterStudio: (
    brief: SubmittedProjectBrief,
    mediaAsset: MediaAssetReference | null
  ) => void;
}

/**
 * Restored original progressive persistent workspace flow:
 * Phase 1 — Initial Project Setup (Left):
 *   1. Category / Project Format
 *   2. Media Upload
 * Phase 2 — Creative Identity (Right — wide column for Chroma Grid):
 *   3. Project Name
 *   4. Creative Brief / Additional Instructions
 *   5. Mood (Chroma Grid + Custom Mood)
 *   6. Creative Direction (Jelly Radio-inspired options)
 * Phase 3 — Project Classification (Left):
 *   7. Genre (Jelly Radio multi-select + Custom Genre)
 *   8. Target Audience (Animated List)
 * Final:
 *   9. Generate Content (Specular Button) -> Studio
 */
export function IdeaMachinePage({
  form,
  onFormChange: setForm,
  unlockedStep,
  onUnlockedStepChange: setUnlockedStep,
  onNavigateLanding,
  onNavigateStudioWorkspace,
  onNavigateSavedProjects,
  onNavigateProfile,
  onStartNewProject,
  onEnterStudio
}: IdeaMachinePageProps) {
  const [activeSection, setActiveSection] = useState<BriefSectionId | null>(() =>
    form.category !== null && unlockedStep >= 2 ? null : 'category'
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  const hasFormat = form.category !== null;
  const showMedia = unlockedStep >= 2 && hasFormat;
  const showName = unlockedStep >= 3;
  const showBrief = unlockedStep >= 4;
  const showMood = unlockedStep >= 5;
  const showDirection = unlockedStep >= 6;
  const showGenre = unlockedStep >= 7;
  const showAudience = unlockedStep >= 8;
  const showGenerate = unlockedStep >= 9;

  // Revalidate existing local media whenever project format changes
  const mediaCompatibilityError = useMemo(() => {
    if (!form.category || !form.mediaAsset) return null;
    const check = validateMediaFile(form.mediaAsset.file, form.category);
    return check.valid
      ? null
      : check.error ?? 'Selected file is incompatible with this format.';
  }, [form.category, form.mediaAsset]);

  const mediaValid = form.mediaAsset !== null && mediaCompatibilityError === null;

  const hasCustomGenre = form.genres.includes(CUSTOM_GENRE_ID);
  const genreValid =
    form.genres.length > 0 &&
    (!hasCustomGenre || form.customGenre.trim().length > 0);

  const isCustomMood = form.mood === CUSTOM_MOOD_ID;
  const moodValid =
    form.mood !== null && (!isCustomMood || form.customMood.trim().length > 0);

  const audienceResolved =
    form.targetAudience === CUSTOM_AUDIENCE_ID
      ? form.customAudience.trim().length > 0
      : form.targetAudience !== null;

  const hasOtherDirection = form.creativeDirections.includes(OTHER_DIRECTION_ID);
  const directionValid =
    form.creativeDirections.length > 0 &&
    (!hasOtherDirection || form.otherDirection.trim().length > 0);

  const activeCategoryMeta = useMemo(
    () => CATEGORY_OPTIONS.find((c) => c.id === form.category) ?? null,
    [form.category]
  );

  const availableGenres = useMemo(
    () => (form.category ? GENRES_BY_CATEGORY[form.category] : []),
    [form.category]
  );

  const isComplete =
    hasFormat &&
    mediaValid &&
    form.projectName.trim().length > 0 &&
    form.creativeBrief.trim().length >= 8 &&
    moodValid &&
    directionValid &&
    genreValid &&
    audienceResolved;

  const advanceTo = useCallback(
    (nextStep: number, nextSection: BriefSectionId | null) => {
      setUnlockedStep((prev) => Math.max(prev, nextStep));
      setActiveSection(nextSection);
    },
    [setUnlockedStep]
  );

  const handleCategorySelect = useCallback(
    (category: ProjectCategory) => {
      const wasNull = form.category === null;
      const nextGenres = GENRES_BY_CATEGORY[category];
      const keptGenres = form.genres.filter(
        (id) => id === CUSTOM_GENRE_ID || nextGenres.some((g) => g.id === id)
      );
      const mediaStillValid = form.mediaAsset
        ? validateMediaFile(form.mediaAsset.file, category).valid
        : true;

      setForm((prev) => ({
        ...prev,
        category,
        genres: keptGenres,
        genre: keptGenres.find((id) => id !== CUSTOM_GENRE_ID) ?? null
      }));

      if (wasNull) {
        advanceTo(2, 'media');
      } else if (!mediaStillValid) {
        setActiveSection('media');
      } else if (keptGenres.length === 0 && unlockedStep >= 7) {
        setActiveSection('genre');
      } else {
        setActiveSection(null);
      }
    },
    [form.category, form.genres, form.mediaAsset, unlockedStep, advanceTo, setForm]
  );

  const handleMediaChange = useCallback(
    (mediaAsset: MediaAssetReference | null) => {
      setForm((prev) => ({ ...prev, mediaAsset }));
      if (!mediaAsset) setActiveSection('media');
    },
    [setForm]
  );

  const handleMediaContinue = useCallback(() => {
    if (!mediaValid) return;
    if (unlockedStep < 3) advanceTo(3, 'projectName');
    else setActiveSection(null);
  }, [mediaValid, unlockedStep, advanceTo]);

  const handleNameContinue = useCallback(() => {
    if (form.projectName.trim().length === 0) return;
    if (unlockedStep < 4) advanceTo(4, 'creativeBrief');
    else setActiveSection(null);
  }, [form.projectName, unlockedStep, advanceTo]);

  const handleBriefContinue = useCallback(() => {
    if (form.creativeBrief.trim().length < 8) return;
    if (unlockedStep < 5) advanceTo(5, 'mood');
    else setActiveSection(null);
  }, [form.creativeBrief, unlockedStep, advanceTo]);

  const handleMoodSelect = useCallback(
    (moodId: string) => {
      setForm((prev) => ({ ...prev, mood: moodId }));
    },
    [setForm]
  );

  const handleMoodContinue = useCallback(
    (nextMoodId?: string) => {
      const targetMood = nextMoodId ?? form.mood;
      const valid =
        targetMood !== null &&
        (targetMood !== CUSTOM_MOOD_ID || form.customMood.trim().length > 0);
      if (!valid) return;
      if (unlockedStep < 6) advanceTo(6, 'direction');
      else setActiveSection(null);
    },
    [form.mood, form.customMood, unlockedStep, advanceTo]
  );

  const handleToggleDirection = useCallback(
    (directionId: string) => {
      setForm((prev) => {
        const exists = prev.creativeDirections.includes(directionId);
        const next = exists
          ? prev.creativeDirections.filter((id) => id !== directionId)
          : [...prev.creativeDirections, directionId];
        return { ...prev, creativeDirections: next };
      });
    },
    [setForm]
  );

  const handleDirectionContinue = useCallback(() => {
    if (!directionValid) return;
    if (unlockedStep < 7) advanceTo(7, 'genre');
    else setActiveSection(null);
  }, [directionValid, unlockedStep, advanceTo]);

  const handleToggleGenre = useCallback(
    (genreId: string) => {
      setForm((prev) => {
        const exists = prev.genres.includes(genreId);
        const nextGenres = exists
          ? prev.genres.filter((id) => id !== genreId)
          : [...prev.genres, genreId];
        return {
          ...prev,
          genres: nextGenres,
          genre: nextGenres.find((id) => id !== CUSTOM_GENRE_ID) ?? null
        };
      });
    },
    [setForm]
  );

  const handleGenreContinue = useCallback(() => {
    if (!genreValid) return;
    if (unlockedStep < 8) advanceTo(8, 'audience');
    else setActiveSection(null);
  }, [genreValid, unlockedStep, advanceTo]);

  const handleAudienceSelect = useCallback(
    (audienceId: string) => {
      setForm((prev) => ({ ...prev, targetAudience: audienceId }));
    },
    [setForm]
  );

  const handleAudienceContinue = useCallback(
    (nextAudienceId?: string) => {
      const targetAudience = nextAudienceId ?? form.targetAudience;
      const valid =
        targetAudience === CUSTOM_AUDIENCE_ID
          ? form.customAudience.trim().length > 0
          : targetAudience !== null;
      if (!valid) return;
      if (unlockedStep < 9) advanceTo(9, null);
      else setActiveSection(null);
    },
    [form.targetAudience, form.customAudience, unlockedStep, advanceTo]
  );

  const handleGenerate = useCallback(() => {
    if (!isComplete || !form.category || !form.mediaAsset || !form.mood) return;

    setIsSubmitting(true);

    const categoryMeta = CATEGORY_OPTIONS.find((c) => c.id === form.category);
    const genreOptions = GENRES_BY_CATEGORY[form.category];
    const genreLabels = Array.from(
      new Set(
        form.genres
          .map((id) => {
            if (id === CUSTOM_GENRE_ID) return form.customGenre.trim();
            return genreOptions.find((g) => g.id === id)?.label ?? '';
          })
          .filter(Boolean)
      )
    );

    const moodLabel = isCustomMood
      ? form.customMood.trim()
      : MOOD_OPTIONS.find((m) => m.id === form.mood)?.label ?? form.mood;

    const audienceMeta = AUDIENCE_OPTIONS.find((a) => a.id === form.targetAudience);
    const isCustomAudience = form.targetAudience === CUSTOM_AUDIENCE_ID;

    const directionLabels = form.creativeDirections.map((id) => {
      if (id === OTHER_DIRECTION_ID) {
        return form.otherDirection.trim() ? `Other: ${form.otherDirection.trim()}` : 'Other';
      }
      return CREATIVE_DIRECTION_OPTIONS.find((d) => d.id === id)?.label ?? id;
    });

    const asset = form.mediaAsset;
    const payload: SubmittedProjectBrief = {
      schemaVersion: '2.1',
      submittedAt: new Date().toISOString(),
      category: form.category,
      categoryLabel: categoryMeta?.label ?? form.category,
      media: {
        id: asset.id,
        fileName: asset.fileName,
        extension: asset.extension,
        mimeType: asset.mimeType,
        sizeBytes: asset.sizeBytes,
        sizeLabel: asset.sizeLabel,
        kind: asset.kind,
        durationSeconds: asset.durationSeconds,
        storageMode: asset.storageMode,
        status: asset.status
      },
      projectName: form.projectName.trim(),
      creativeBrief: form.creativeBrief.trim(),
      genre: genreLabels.join(', '),
      mood: moodLabel,
      targetAudience: isCustomAudience
        ? form.customAudience.trim()
        : audienceMeta?.label ?? '',
      isCustomAudience,
      creativeDirections: directionLabels,
      otherDirection: hasOtherDirection ? form.otherDirection.trim() : '',
      customInstructions: form.customInstructions.trim()
    };

    window.setTimeout(() => {
      setIsSubmitting(false);
      onEnterStudio(payload, asset);
    }, 240);
  }, [form, isComplete, isCustomMood, hasOtherDirection, onEnterStudio]);

  const isFormatEditing = activeSection === 'category' || !hasFormat;
  const isMediaEditing =
    activeSection === 'media' || unlockedStep === 2 || !mediaValid;
  const isNameEditing = activeSection === 'projectName' || unlockedStep === 3;
  const isBriefEditing = activeSection === 'creativeBrief' || unlockedStep === 4;
  const isMoodEditing =
    activeSection === 'mood' || unlockedStep === 5 || (showMood && !moodValid);
  const isDirectionEditing =
    activeSection === 'direction' ||
    unlockedStep === 6 ||
    (showDirection && !directionValid);
  const isGenreEditing =
    activeSection === 'genre' || unlockedStep === 7 || (showGenre && !genreValid);
  const isAudienceEditing =
    activeSection === 'audience' ||
    unlockedStep === 8 ||
    (showAudience && !audienceResolved);

  const boardModeClass =
    !hasFormat || isFormatEditing
      ? 'is-initial'
      : !showName
        ? 'is-upload-stage'
        : 'is-two-col';

  return (
    <div className="im-page">
      <div className="im-page__backdrop" aria-hidden="true" />

      <GlobalNav
        activeRoute="idea-machine"
        onNavigateLanding={onNavigateLanding}
        onNavigateIdeaMachine={() => {
          // Already on Idea Machine
        }}
        onNavigateStudioWorkspace={onNavigateStudioWorkspace}
        onNavigateSavedProjects={onNavigateSavedProjects}
        onNavigateProfile={onNavigateProfile}
        onStartNewProject={onStartNewProject}
      />

      <main className="im-main">
        <section
          className={`im-intro${hasFormat ? ' is-compact' : ''}`}
          aria-label="Introduction"
        >
          <h1 className="im-intro__title">Let&apos;s shape your next release.</h1>
          {!hasFormat && (
            <p className="im-intro__sub">
              Start with an idea. We&apos;ll help you build its identity.
            </p>
          )}
        </section>

        {/* Restored original 2-column editorial canvas; wide right column hosts Chroma Grid */}
        <div className={`im-board ${boardModeClass}`}>
          <div className="im-col im-col--left">
            {/* LEFT 01: PROJECT FORMAT */}
            <section
              className={`im-cell im-cell--format${isFormatEditing ? ' is-wide is-editing' : ' is-settled'}`}
              aria-labelledby="board-format-label"
            >
              <div className="im-cell__head">
                <span id="board-format-label" className="im-cell__label">
                  Project Format
                </span>
                {hasFormat && !isFormatEditing && (
                  <EditPencilButton
                    label="Edit project format"
                    onClick={() => setActiveSection('category')}
                  />
                )}
              </div>
              <CategorySelector
                categories={CATEGORY_OPTIONS}
                selectedCategory={form.category}
                isActive={isFormatEditing}
                onSelect={handleCategorySelect}
                onRequestChange={() => setActiveSection('category')}
              />
            </section>

            {/* LEFT 02: MEDIA UPLOAD */}
            {showMedia && showName && form.category && (
              <section
                className={`im-cell im-cell--media im-cell--reveal${isMediaEditing ? ' is-editing' : ' is-settled'}`}
                aria-labelledby="board-media-label"
              >
                <div className="im-cell__head">
                  <span id="board-media-label" className="im-cell__label">
                    Media
                  </span>
                  {unlockedStep > 2 && mediaValid && !isMediaEditing && (
                    <EditPencilButton
                      label="Edit media"
                      onClick={() => setActiveSection('media')}
                    />
                  )}
                </div>
                <MediaUpload
                  category={form.category}
                  asset={form.mediaAsset}
                  compatibilityError={mediaCompatibilityError}
                  isActive={isMediaEditing}
                  onAssetChange={handleMediaChange}
                  onContinue={handleMediaContinue}
                />
              </section>
            )}

            {/* LEFT 07: GENRE (Jelly Radio multi-select + Custom) */}
            {showGenre && (
              <section
                className={`im-cell im-cell--genre im-cell--reveal${isGenreEditing ? ' is-editing' : ' is-settled'}`}
                aria-labelledby="board-genre-label"
              >
                <div className="im-cell__head">
                  <span id="board-genre-label" className="im-cell__label">
                    Genre
                  </span>
                  {unlockedStep > 7 && genreValid && !isGenreEditing && (
                    <EditPencilButton
                      label="Edit genre"
                      onClick={() => setActiveSection('genre')}
                    />
                  )}
                </div>
                <GenreSelector
                  category={form.category}
                  categoryLabel={activeCategoryMeta?.label ?? 'Project'}
                  options={availableGenres}
                  selectedGenres={form.genres}
                  customGenre={form.customGenre}
                  isActive={isGenreEditing}
                  onToggleGenre={handleToggleGenre}
                  onCustomGenreChange={(customGenre) =>
                    setForm((prev) => ({ ...prev, customGenre }))
                  }
                  onContinue={handleGenreContinue}
                  onEdit={() => setActiveSection('genre')}
                />
              </section>
            )}

            {/* LEFT 08: TARGET AUDIENCE (Animated List) */}
            {showAudience && (
              <section
                className={`im-cell im-cell--audience im-cell--reveal${isAudienceEditing ? ' is-editing' : ' is-settled'}`}
                aria-labelledby="board-audience-label"
              >
                <div className="im-cell__head">
                  <span id="board-audience-label" className="im-cell__label">
                    Target Audience
                  </span>
                  {unlockedStep > 8 && audienceResolved && !isAudienceEditing && (
                    <EditPencilButton
                      label="Edit target audience"
                      onClick={() => setActiveSection('audience')}
                    />
                  )}
                </div>
                <AudienceSelector
                  options={AUDIENCE_OPTIONS}
                  selectedAudienceId={form.targetAudience}
                  customAudience={form.customAudience}
                  isActive={isAudienceEditing}
                  onSelectAudience={handleAudienceSelect}
                  onCustomAudienceChange={(customAudience) =>
                    setForm((prev) => ({ ...prev, customAudience }))
                  }
                  onContinue={handleAudienceContinue}
                  onEdit={() => setActiveSection('audience')}
                />
              </section>
            )}
          </div>

          {(showMedia && !showName && form.category) || showName ? (
            <div className="im-col im-col--right">
              {/* During Step 2 upload stage, Media sits beside Format for balance */}
              {showMedia && !showName && form.category && (
                <section
                  className={`im-cell im-cell--media im-cell--reveal${isMediaEditing ? ' is-editing' : ' is-settled'}`}
                  aria-labelledby="board-media-label"
                >
                  <div className="im-cell__head">
                    <span id="board-media-label" className="im-cell__label">
                      Media
                    </span>
                  </div>
                  <MediaUpload
                    category={form.category}
                    asset={form.mediaAsset}
                    compatibilityError={mediaCompatibilityError}
                    isActive={isMediaEditing}
                    onAssetChange={handleMediaChange}
                    onContinue={handleMediaContinue}
                  />
                </section>
              )}

              {/* RIGHT 03: PROJECT NAME */}
              {showName && (
                <section
                  className={`im-cell im-cell--name im-cell--reveal${isNameEditing ? ' is-editing' : ' is-settled'}`}
                  aria-labelledby="board-name-label"
                >
                  <div className="im-cell__head">
                    <span id="board-name-label" className="im-cell__label">
                      Project Name
                    </span>
                    {unlockedStep > 3 && !isNameEditing && (
                      <EditPencilButton
                        label="Edit project name"
                        onClick={() => setActiveSection('projectName')}
                      />
                    )}
                  </div>
                  <ProjectNameInput
                    value={form.projectName}
                    isActive={isNameEditing}
                    onChange={(projectName) =>
                      setForm((prev) => ({ ...prev, projectName }))
                    }
                    onContinue={handleNameContinue}
                    onEdit={() => setActiveSection('projectName')}
                  />
                </section>
              )}

              {/* RIGHT 04: CREATIVE BRIEF */}
              {showBrief && (
                <section
                  className={`im-cell im-cell--brief im-cell--reveal${isBriefEditing ? ' is-editing' : ' is-settled'}`}
                  aria-labelledby="board-brief-label"
                >
                  <div className="im-cell__head">
                    <span id="board-brief-label" className="im-cell__label">
                      Creative Brief
                    </span>
                    {unlockedStep > 4 && !isBriefEditing && (
                      <EditPencilButton
                        label="Edit creative brief"
                        onClick={() => setActiveSection('creativeBrief')}
                      />
                    )}
                  </div>
                  <CreativeBriefInput
                    value={form.creativeBrief}
                    isActive={isBriefEditing}
                    onChange={(creativeBrief) =>
                      setForm((prev) => ({ ...prev, creativeBrief }))
                    }
                    onContinue={handleBriefContinue}
                    onEdit={() => setActiveSection('creativeBrief')}
                  />
                </section>
              )}

              {/* RIGHT 05: MOOD (Chroma Grid + Custom Mood) */}
              {showMood && (
                <section
                  className={`im-cell im-cell--mood im-cell--reveal${isMoodEditing ? ' is-editing' : ' is-settled'}`}
                  aria-labelledby="board-mood-label"
                >
                  <div className="im-cell__head">
                    <span id="board-mood-label" className="im-cell__label">
                      Mood
                    </span>
                    {unlockedStep > 5 && moodValid && !isMoodEditing && (
                      <EditPencilButton
                        label="Edit mood"
                        onClick={() => setActiveSection('mood')}
                      />
                    )}
                  </div>
                  <MoodSelector
                    moods={MOOD_OPTIONS}
                    selectedMood={form.mood}
                    customMood={form.customMood}
                    isActive={isMoodEditing}
                    onSelect={handleMoodSelect}
                    onCustomMoodChange={(customMood) =>
                      setForm((prev) => ({ ...prev, customMood }))
                    }
                    onContinue={handleMoodContinue}
                    onRequestChange={() => setActiveSection('mood')}
                  />
                </section>
              )}

              {/* RIGHT 06: CREATIVE DIRECTION (Jelly Radio-inspired options) */}
              {showDirection && (
                <section
                  className={`im-cell im-cell--direction im-cell--reveal${isDirectionEditing ? ' is-editing' : ' is-settled'}`}
                  aria-labelledby="board-direction-label"
                >
                  <div className="im-cell__head">
                    <span id="board-direction-label" className="im-cell__label">
                      Creative Direction
                    </span>
                    {unlockedStep > 6 && directionValid && !isDirectionEditing && (
                      <EditPencilButton
                        label="Edit creative direction"
                        onClick={() => setActiveSection('direction')}
                      />
                    )}
                  </div>
                  <CreativeDirectionSelector
                    options={CREATIVE_DIRECTION_OPTIONS}
                    selectedDirections={form.creativeDirections}
                    otherDirection={form.otherDirection}
                    customInstructions={form.customInstructions}
                    isActive={isDirectionEditing}
                    onToggleDirection={handleToggleDirection}
                    onOtherDirectionChange={(otherDirection) =>
                      setForm((prev) => ({ ...prev, otherDirection }))
                    }
                    onCustomInstructionsChange={(customInstructions) =>
                      setForm((prev) => ({ ...prev, customInstructions }))
                    }
                    onContinue={handleDirectionContinue}
                    onEdit={() => setActiveSection('direction')}
                  />
                </section>
              )}
            </div>
          ) : null}
        </div>

        {/* FINAL 09: GENERATE CONTENT (Specular Button) */}
        {showGenerate && (
          <section className="im-final im-cell--reveal" aria-label="Generate content">
            <GenerateButton
              disabled={!isComplete}
              isSubmitting={isSubmitting}
              onClick={handleGenerate}
            />
          </section>
        )}
      </main>
    </div>
  );
}

export default IdeaMachinePage;
