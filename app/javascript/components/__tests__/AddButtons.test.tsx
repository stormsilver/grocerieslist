import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { PropsWithChildren } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Category } from '../../models/Category';
import { AddCategoryButton } from '../AddCategoryButton';
import { AddItemButton } from '../AddItemButton';

const createCategory = vi.fn();
const createItem = vi.fn();
const save = vi.fn(() => Promise.resolve());

const mockCategory = new Category({ name: 'Pantry' });
mockCategory.id = 1;

vi.mock('@tanstack/react-query', () => ({
  useQuery: () => ({ data: [mockCategory] }),
}));

vi.mock('../../contexts/ApiContext', () => ({
  useApi: () => ({
    api: {
      createCategory,
      createItem,
      getCategories: () => ({ queryKey: ['categories'] }),
    },
    save,
  }),
}));

vi.mock('react-bootstrap/Modal', () => {
  const Modal = ({ show, children }: PropsWithChildren<{ show: boolean }>) => (show ? <div>{children}</div> : null);
  Modal.Header = ({ children }: PropsWithChildren) => <div>{children}</div>;
  Modal.Title = ({ children }: PropsWithChildren) => <div>{children}</div>;
  Modal.Body = ({ children }: PropsWithChildren) => <div>{children}</div>;
  Modal.Footer = ({ children }: PropsWithChildren) => <div>{children}</div>;

  return {
    __esModule: true,
    default: Modal,
  };
});

vi.mock('react-bootstrap/Button', () => ({
  __esModule: true,
  default: ({ children, ...props }: PropsWithChildren<Record<string, unknown>>) => (
    <button type="button" {...props}>
      {children}
    </button>
  ),
}));

vi.mock('react-bootstrap/Form', () => {
  const Form = ({ children }: PropsWithChildren) => <div>{children}</div>;
  Form.Group = ({ children }: PropsWithChildren) => <div>{children}</div>;
  Form.Control = (props: Record<string, unknown>) => <input {...props} />;
  Form.Select = ({ children, ...props }: PropsWithChildren<Record<string, unknown>>) => (
    <select {...props}>{children}</select>
  );

  return {
    __esModule: true,
    default: Form,
  };
});

vi.mock('react-bootstrap/Alert', () => {
  const Alert = ({ children }: PropsWithChildren) => <div>{children}</div>;
  Alert.Heading = ({ children }: PropsWithChildren) => <div>{children}</div>;

  return {
    __esModule: true,
    default: Alert,
  };
});

describe('Add buttons', () => {
  afterEach(() => {
    cleanup();
    createCategory.mockClear();
    createItem.mockClear();
    save.mockClear();
  });

  it('creates a category on save', () => {
    const { container } = render(<AddCategoryButton />);

    const button = container.querySelector('button');
    expect(button).not.toBeNull();
    if (button) {
      fireEvent.click(button);
    }
    fireEvent.change(screen.getByPlaceholderText('Category name'), { target: { value: 'Frozen' } });
    fireEvent.click(screen.getByText('Save'));

    expect(createCategory).toHaveBeenCalledWith(expect.objectContaining({ name: 'Frozen' }));
    expect(save).toHaveBeenCalled();
  });

  it('creates an item on save', () => {
    const { container } = render(<AddItemButton category={mockCategory} />);

    const button = container.querySelector('button');
    expect(button).not.toBeNull();
    if (button) {
      fireEvent.click(button);
    }
    fireEvent.change(screen.getByPlaceholderText('Item name'), { target: { value: 'Milk' } });
    fireEvent.click(screen.getByText('Save'));

    expect(createItem).toHaveBeenCalledWith(expect.objectContaining({ name: 'Milk', categoryId: 1, needed: true }));
    expect(save).toHaveBeenCalled();
  });
});
