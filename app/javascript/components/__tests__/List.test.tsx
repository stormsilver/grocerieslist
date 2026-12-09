import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Category as CategoryModel } from '../../models/Category';
import { Item } from '../../models/Item';
import { List } from '../List';

const makeCategory = (id: number, name: string): CategoryModel => {
  const category = new CategoryModel({ name });
  category.id = id;
  return category;
};

const makeItem = (id: number, name: string, categoryId: number): Item => {
  const item = new Item({ name, categoryId, needed: false });
  item.id = id;
  return item;
};

const categories = [makeCategory(1, 'Pantry'), makeCategory(2, 'Frozen')];

const itemsByCategory: Record<number, Item[]> = {
  1: [makeItem(11, 'Milk', 1), makeItem(12, 'Bread', 1)],
  2: [makeItem(21, 'Ice Cream', 2)],
};

vi.mock('@tanstack/react-query', () => ({
  useQuery: ({ queryKey }: { queryKey: string[] }) => {
    if (queryKey[0] === 'categories') return { data: categories };
    if (queryKey[0] === 'items-by-category') return { data: itemsByCategory };
    return { data: null };
  },
}));

vi.mock('../../contexts/ApiContext', () => ({
  useApi: () => ({
    api: {
      getCategories: () => ({ queryKey: ['categories'] }),
      getItemsByCategory: () => ({ queryKey: ['items-by-category'] }),
    },
    sync: vi.fn(),
  }),
}));

vi.mock('../SortableLists', () => ({
  SortableLists: ({ children }: PropsWithChildren) => <div>{children}</div>,
}));

vi.mock('../list/Category', () => ({
  Category: ({ category, items }: { category: CategoryModel; items: Item[] }) => (
    <div data-testid={`category-${String(category.id)}`}>{items.map((item) => item.name).join(',')}</div>
  ),
}));

vi.mock('../AddCategoryButton', () => ({
  AddCategoryButton: () => <div>Add Category</div>,
}));

describe('List', () => {
  afterEach(() => {
    cleanup();
  });

  it('filters items by search term', () => {
    render(<List />);

    fireEvent.change(screen.getByPlaceholderText('Search...'), { target: { value: 'milk' } });

    expect(screen.getByTestId('category-1')).toHaveTextContent('Milk');
    expect(screen.getByTestId('category-2')).toHaveTextContent('');
  });

  it('toggles all categories', () => {
    render(<List />);

    const expandButtons = screen.getAllByRole('button', { name: 'Expand all categories' });
    const expandButton = expandButtons[0];
    expect(expandButton).toBeDefined();
    if (expandButton) {
      fireEvent.click(expandButton);
    }

    expect(screen.getByRole('button', { name: 'Collapse all categories' })).toBeInTheDocument();
  });
});
