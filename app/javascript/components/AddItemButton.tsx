import { useState } from 'react';
import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Form from 'react-bootstrap/Form';
import Modal from 'react-bootstrap/Modal';
import { SaveError } from '../api/BagOfHolding';
import { useApi } from '../contexts/ApiContext';
import type { Category } from '../models/Category';
import { Item } from '../models/Item';
import { CategorySelector } from './CategorySelector';

export interface AddItemButtonProps {
  category?: Category;
}

export const AddItemButton = ({ category }: AddItemButtonProps) => {
  const { api, save } = useApi();
  const [error, setError] = useState<Error | null>(null);
  const [itemName, setItemName] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<Category | undefined>(category);
  const [showModal, setShowModal] = useState(false);

  const handleClose = () => setShowModal(false);
  const handleShow = () => setShowModal(true);
  const handleSave = () => {
    if (!selectedCategory || typeof selectedCategory.id !== 'number') {
      setError(new Error('Please select a category'));
      return;
    }

    api.createItem(new Item({ name: itemName, categoryId: selectedCategory.id, needed: true }));
    save()
      .then(handleClose)
      .catch((err: unknown) => {
        setError(err instanceof Error ? err : new Error(String(err)));
      });
  };

  const renderError = () => {
    if (!error) return null;

    console.error('Error saving item', error);

    const errorText = error instanceof SaveError ? error.details.errors?.join(', ') || error.message : error.message;

    return (
      <Alert variant="danger">
        <Alert.Heading>Error saving</Alert.Heading>
        {errorText}
      </Alert>
    );
  };

  const renderModal = () => {
    return (
      <Modal show={showModal} onHide={handleClose} centered>
        <Modal.Header closeButton>
          <Modal.Title>Add Item</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {renderError()}
          <Form.Group className="mb-3">
            <Form.Control
              required
              type="text"
              placeholder="Item name"
              value={itemName}
              onChange={(e) => setItemName(e.target.value)}
            />
          </Form.Group>
          <CategorySelector category={selectedCategory} onSelect={setSelectedCategory} />
        </Modal.Body>
        <Modal.Footer>
          <Button variant="primary" onClick={handleSave}>
            Save
          </Button>
        </Modal.Footer>
      </Modal>
    );
  };

  return (
    <>
      {renderModal()}
      <button type="button" className="btn" onClick={handleShow}>
        <i className="bi bi-plus-circle"></i>
      </button>
    </>
  );
};
