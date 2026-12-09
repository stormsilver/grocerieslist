import classNames from 'classnames';

export interface NeededItemsToggleProps {
  neededItemsOnly: boolean;
  onToggle: () => void;
}

export const NeededItemsToggle = ({ neededItemsOnly, onToggle }: NeededItemsToggleProps) => {
  const buttonText = neededItemsOnly ? 'Show all' : 'Generate list';

  const className = classNames('needed-items-toggle', 'btn', {
    'btn-primary': !neededItemsOnly,
    'btn-info': neededItemsOnly,
  });

  return (
    <button type="button" className={className} onClick={onToggle}>
      {buttonText}
    </button>
  );
};
