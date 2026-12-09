import classNames from 'classnames';
import { useState, type ChangeEvent, type HTMLAttributes, type ReactNode, type Ref } from 'react';
import { useApi } from '../contexts/ApiContext';
import type { ListableItem } from '../types/api';
import { CheckCircle } from './CheckCircle';

export interface ItemProps<T extends ListableItem = ListableItem> extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'children'
> {
  dragging?: boolean;
  item: T;
  neededItemsOnly?: boolean;
  children?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

export const Item = <T extends ListableItem>({
  dragging = false,
  item,
  neededItemsOnly = false,
  children,
  ref,
  ...props
}: ItemProps<T>) => {
  const { sync } = useApi();
  const [checked, setChecked] = useState(!item.needed);
  const [name, setName] = useState(item.name);
  const [prevNeeded, setPrevNeeded] = useState(item.needed);
  const [prevName, setPrevName] = useState(item.name);

  if (item.needed !== prevNeeded) {
    setPrevNeeded(item.needed);
    setChecked(!item.needed);
  }

  if (item.name !== prevName) {
    setPrevName(item.name);
    setName(item.name);
  }

  const onCheckUncheck = (event: ChangeEvent<HTMLInputElement>) => {
    // ApiModel instances are intentionally mutable and synced after local edits.
    // eslint-disable-next-line react-hooks/immutability
    item.needed = !event.target.checked;
    setPrevNeeded(item.needed);
    setChecked(!item.needed);
    sync();
  };

  const onItemNameChange = (event: ChangeEvent<HTMLInputElement>) => {
    // ApiModel instances are intentionally mutable and synced after local edits.
    // eslint-disable-next-line react-hooks/immutability
    item.name = event.target.value;
    setPrevName(item.name);
    setName(item.name);
    sync();
  };

  const className = classNames('item d-flex justify-content-between', {
    dragging,
    'visually-hidden': neededItemsOnly && checked,
  });

  return (
    <div ref={ref} {...props}>
      <div className={className}>
        <div className="justify-content-start">
          <CheckCircle id={`item-${String(item.id ?? item.itemId)}`} checked={checked} onChange={onCheckUncheck} />
          <input className="item-name" type="text" value={name} onChange={onItemNameChange} />
        </div>
        {children}
      </div>
    </div>
  );
};
