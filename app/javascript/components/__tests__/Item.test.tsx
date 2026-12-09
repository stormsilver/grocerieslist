import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Item as ItemModel } from '../../models/Item';
import { Item } from '../Item';

const sync = vi.fn();

vi.mock('../../contexts/ApiContext', () => ({
  useApi: () => ({ sync }),
}));

const makeItem = (id: number, name: string, needed: boolean): ItemModel => {
  const item = new ItemModel({ name, needed });
  item.id = id;
  return item;
};

describe('Item', () => {
  afterEach(() => {
    cleanup();
    sync.mockClear();
  });

  it('updates needed state and syncs', async () => {
    const item = makeItem(1, 'Milk', true);

    render(<Item item={item} />);

    await userEvent.click(screen.getByRole('checkbox'));

    expect(item.needed).toBe(false);
    expect(sync).toHaveBeenCalled();
  });

  it('updates name and syncs', () => {
    const item = makeItem(2, 'Eggs', false);

    render(<Item item={item} />);

    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'Eggs 2' } });

    expect(item.name).toBe('Eggs 2');
    expect(sync).toHaveBeenCalled();
  });

  it('syncs checked state when needed changes', () => {
    const item = makeItem(3, 'Bread', true);

    const { rerender } = render(<Item item={item} />);

    expect(screen.getByRole('checkbox')).not.toBeChecked();

    item.needed = false;
    rerender(<Item item={item} />);
    expect(screen.getByRole('checkbox')).toBeChecked();

    item.needed = true;
    rerender(<Item item={item} />);
    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });

  it('syncs name input when item name changes', () => {
    const item = makeItem(4, 'Eggs', false);

    const { rerender } = render(<Item item={item} />);

    expect(screen.getByRole('textbox')).toHaveValue('Eggs');

    item.name = 'Eggs Deluxe';
    rerender(<Item item={item} />);
    expect(screen.getByRole('textbox')).toHaveValue('Eggs Deluxe');
  });

  it('hides items when needed-only and item is not needed', () => {
    const item = makeItem(5, 'Flour', false);

    const { rerender } = render(<Item item={item} neededItemsOnly={true} />);
    const itemRow = screen.getByRole('textbox').closest('.item');
    expect(itemRow).toHaveClass('visually-hidden');

    item.needed = true;
    rerender(<Item item={item} neededItemsOnly={true} />);
    expect(screen.getByRole('textbox').closest('.item')).not.toHaveClass('visually-hidden');

    rerender(<Item item={item} neededItemsOnly={false} />);
    expect(screen.getByRole('textbox').closest('.item')).not.toHaveClass('visually-hidden');
  });
});
