import { useId, useMemo, useState } from 'react';
import type { GenreOption, ProjectCategory } from '../../types/ideaMachine';
import JellyRadioGroup from './JellyRadioGroup';

export const CUSTOM_GENRE_ID = '__custom_genre__';

export interface GenreSelectorProps {
  category: ProjectCategory | null;
  categoryLabel: string;
  options: GenreOption[];
  selectedGenres: string[];
  customGenre: string;
  isActive: boolean;
  onToggleGenre: (genreId: string) => void;
  onCustomGenreChange: (value: string) => void;
  onContinue: () => void;
  onEdit: () => void;
}

/**
 * Multi-genre selector built directly on the approved React Bits JellyRadioGroup.
 * Supports multiple genre selection + optional custom genre input.
 * Unselected chips collapse only after Continue (not prematurely on selection).
 */
export function GenreSelector({
  options,
  selectedGenres,
  customGenre,
  isActive,
  onToggleGenre,
  onCustomGenreChange,
  onContinue,
  onEdit
}: GenreSelectorProps) {
  const inputId = useId();
  const [isExpanded, setIsExpanded] = useState(true);

  const hasCustom = selectedGenres.includes(CUSTOM_GENRE_ID);

  const jellyOptions = useMemo(
    () => [...options, { id: CUSTOM_GENRE_ID, label: '+ Custom' }],
    [options]
  );

  const resolvedLabels = useMemo(
    () =>
      selectedGenres
        .map((id) => {
          if (id === CUSTOM_GENRE_ID) return customGenre.trim();
          return options.find((o) => o.id === id)?.label ?? '';
        })
        .filter(Boolean),
    [selectedGenres, customGenre, options]
  );

  const isValid =
    selectedGenres.length > 0 && (!hasCustom || customGenre.trim().length > 0);

  if (!isActive && resolvedLabels.length > 0) {
    return (
      <div className="im-board-pills">
        {resolvedLabels.map((label) => (
          <button
            key={label}
            type="button"
            className="im-board-pill"
            onClick={() => {
              setIsExpanded(true);
              onEdit();
            }}
          >
            {label}
          </button>
        ))}
      </div>
    );
  }

  const isCollapsed = !isExpanded && isValid;

  const handleToggle = (genreId: string) => {
    if (isCollapsed) {
      setIsExpanded(true);
      return;
    }
    onToggleGenre(genreId);
  };

  const handleContinue = () => {
    if (!isValid) return;
    setIsExpanded(false);
    onContinue();
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <JellyRadioGroup
        ariaLabel="Project genres"
        options={jellyOptions}
        multiple
        values={selectedGenres}
        collapsed={isCollapsed}
        onToggle={handleToggle}
      />

      {hasCustom && !isCollapsed && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', maxWidth: '380px' }}>
          <label
            htmlFor={inputId}
            style={{
              fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
              fontSize: '11px',
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              color: 'rgba(232, 227, 217, 0.72)'
            }}
          >
            Custom genre
          </label>
          <input
            id={inputId}
            type="text"
            value={customGenre}
            maxLength={60}
            autoComplete="off"
            placeholder="e.g. Synthwave, Neo-Soul…"
            onChange={(e) => onCustomGenreChange(e.target.value)}
            style={{
              width: '100%',
              minHeight: '44px',
              padding: '0 13px',
              borderRadius: '8px',
              border: '1px solid rgba(232, 227, 217, 0.24)',
              background: 'rgba(244, 239, 230, 0.04)',
              color: '#f4efe6',
              fontSize: '14px',
              fontFamily: 'inherit'
            }}
          />
        </div>
      )}

      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
        <button
          type="button"
          className="im-continue-btn"
          disabled={!isValid}
          onClick={handleContinue}
        >
          Continue
        </button>
        {isCollapsed && (
          <button
            type="button"
            className="im-text-action"
            onClick={() => setIsExpanded(true)}
          >
            Change genre
          </button>
        )}
      </div>
    </div>
  );
}

export default GenreSelector;
