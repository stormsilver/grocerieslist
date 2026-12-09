import type { ChangeEventHandler } from 'react';

export interface CheckCircleProps {
  id: string;
  checked: boolean;
  onChange: ChangeEventHandler<HTMLInputElement>;
}

export const CheckCircle = ({ id, checked, onChange }: CheckCircleProps) => {
  const iconClass = checked ? 'bi bi-check-circle-fill' : 'bi bi-circle';

  return (
    <span className="check-circle">
      <input type="checkbox" className="btn-check" id={id} checked={checked} onChange={onChange} />
      <label className="btn" htmlFor={id}>
        <i className={iconClass}></i>
      </label>
    </span>
  );
};
