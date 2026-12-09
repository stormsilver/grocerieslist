import classNames from 'classnames';
import type { KeyboardEvent, MouseEvent, PropsWithChildren, Ref } from 'react';

export interface SectionHeaderProps extends PropsWithChildren {
  title: string;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  dragOver?: boolean;
  ref?: Ref<HTMLDivElement>;
}

export const SectionHeader = ({
  title,
  collapsed = false,
  onToggleCollapse,
  children,
  dragOver = false,
  ref,
}: SectionHeaderProps) => {
  const handleHeaderClick = (event: MouseEvent<HTMLDivElement>) => {
    if (!onToggleCollapse) return;
    if (event.target instanceof Element && event.target.closest('button, a, input, select, textarea')) return;
    onToggleCollapse();
  };

  const handleHeaderKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!onToggleCollapse) return;
    if (event.target !== event.currentTarget) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onToggleCollapse();
    }
  };

  const renderCollapse = () => {
    if (!onToggleCollapse) return null;

    const iconClassName = classNames('bi', {
      'bi-chevron-down': !collapsed,
      'bi-chevron-right': collapsed,
    });

    const handleButtonClick = (event: MouseEvent<HTMLButtonElement>) => {
      event.stopPropagation();
      onToggleCollapse();
    };

    return (
      <button type="button" className="btn collapse-button" onClick={handleButtonClick}>
        <i className={iconClassName}></i>
      </button>
    );
  };

  const containerClassName = classNames('section-header d-flex justify-content-between container-fluid', {
    'section-header--clickable': Boolean(onToggleCollapse),
    'section-header--drag-over': dragOver,
  });

  const containerProps = onToggleCollapse
    ? {
        role: 'button' as const,
        tabIndex: 0,
        onClick: handleHeaderClick,
        onKeyDown: handleHeaderKeyDown,
      }
    : {};

  return (
    <div className={containerClassName} ref={ref} {...containerProps}>
      <div className="justify-content-start">
        {renderCollapse()}
        <h6 className="display-6">{title}</h6>
      </div>
      {children}
    </div>
  );
};
