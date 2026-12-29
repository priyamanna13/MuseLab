import './EditPencilButton.css';

export interface EditPencilButtonProps {
  label: string;
  onClick: () => void;
  variant?: 'default' | 'overlay';
}

export function EditPencilButton({
  label,
  onClick,
  variant = 'default'
}: EditPencilButtonProps) {
  return (
    <button
      type="button"
      className={`im-pencil${variant === 'overlay' ? ' im-pencil--overlay' : ''}`}
      aria-label={label}
      title={label}
      onClick={onClick}
    >
      <svg
        width="13"
        height="13"
        viewBox="0 0 16 16"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <path
          d="M11.6 2.1a1.5 1.5 0 0 1 2.12 0l.18.18a1.5 1.5 0 0 1 0 2.12L6.2 12.1 2.5 13l.9-3.7 8.2-7.2Z"
          stroke="currentColor"
          strokeWidth="1.25"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </button>
  );
}

export default EditPencilButton;
