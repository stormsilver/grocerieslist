import { useQuery } from '@tanstack/react-query';
import type { ChangeEvent } from 'react';
import Form from 'react-bootstrap/Form';
import { useApi } from '../contexts/ApiContext';
import type { Category } from '../models/Category';

export interface CategorySelectorProps {
  category: Category | undefined;
  onSelect: (category: Category | undefined) => void;
}

export const CategorySelector = ({ category, onSelect }: CategorySelectorProps) => {
  const { api } = useApi();
  const { data: categories } = useQuery(api.getCategories());
  if (!categories) return null;

  const selectedCategoryId = category?.id !== undefined ? String(category.id) : '';
  const handleSelect = (e: ChangeEvent<HTMLSelectElement>) => {
    const categoryId = parseInt(e.target.value, 10);
    onSelect(categories.find((c) => c.id === categoryId));
  };

  return (
    <Form.Group>
      <Form.Select value={selectedCategoryId} onChange={handleSelect} required>
        <option value="">Select a category</option>
        {categories.map((c) => (
          <option key={c.id} value={c.id}>
            {c.name}
          </option>
        ))}
      </Form.Select>
    </Form.Group>
  );
};
