import { useState } from 'react';
import type { GenreOption, ProjectCategory } from '../../types/ideaMachine';
import JellyRadioGroup from './JellyRadioGroup';

export interface GenreSelectorProps {
  category: ProjectCategory | null;
  categoryLabel: string;
  options: GenreOption[];
  value: string | null;
  isActive: boolean;
  onChange: (genreId: string) => void;
  onContinue: () => void;
  onEdit: () => void;
}

export function GenreSelector({
  options,
  value,
  isActive,
  onChange,
  onContinue,
  onEdit
}: GenreSelectorProps) {
  const [isExpanded, setIsExpanded] = useState(value === null);
  const activeOption = options.find((o) => o.id === value) ?? null;

  if (!isActive && activeOption) {
    return (
      <div className="im-board-pills">
        <button
          type="button"
          className="im-board-pill"
          onClick={() => {
            setIsExpanded(true);
            onEdit();
          }}
        >
          {activeOption.label}
        </button>
      </div>
    );
  }

  const isCollapsed = value !== null && !isExpanded;

  const handleSelect = (genreId: string) => {
    // If clicking the already-selected pill while collapsed, reopen the full list
    if (isCollapsed && genreId === value) {
      setIsExpanded(true);
      return;
    }
    onChange(genreId);
    setIsExpanded(false);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
      <JellyRadioGroup
        ariaLabel="Project genre"
        options={options}
        value={value}
        collapsed={isCollapsed}
        onChange={handleSelect}
      />
      <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
        <button
          type="button"
          className="im-continue-btn"
          disabled={value === null}
          onClick={onContinue}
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
