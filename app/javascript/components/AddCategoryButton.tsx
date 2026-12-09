import { useState } from 'react';
import Alert from 'react-bootstrap/Alert';
import Button from 'react-bootstrap/Button';
import Form from 'react-bootstrap/Form';
import Modal from 'react-bootstrap/Modal';
import { useApi } from '../contexts/ApiContext';
import { Category } from '../models/Category';

export const AddCategoryButton = () => {
  const { api, save } = useApi();
  const [error, setError] = useState<Error | null>(null);
  const [categoryName, setCategoryName] = useState('');
  const [showModal, setShowModal] = useState(false);

  const handleClose = () => setShowModal(false);
  const handleShow = () => setShowModal(true);
  const handleSave = () => {
    api.createCategory(new Category({ name: categoryName }));
    save()
      .then(handleClose)
      .catch((err: unknown) => {
        setError(err instanceof Error ? err : new Error(String(err)));
      });
  };

  const renderError = () => {
    if (!error) return null;

    console.error('Error saving category', error);

    return (
      <Alert variant="danger">
        <Alert.Heading>Error saving</Alert.Heading>
        {error.message}
      </Alert>
    );
  };

  const renderModal = () => {
    return (
      <Modal show={showModal} onHide={handleClose} centered>
        <Modal.Header closeButton>
          <Modal.Title>Add Category</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {renderError()}
          <Form.Group className="mb-3">
            <Form.Control
              required
              type="text"
              placeholder="Category name"
              value={categoryName}
              onChange={(e) => setCategoryName(e.target.value)}
            />
          </Form.Group>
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
        <i className="bi bi-plus-square"></i>
      </button>
    </>
  );
};
