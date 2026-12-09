import type { ChangeEvent } from 'react';

export interface SearchProps {
  onSearch: (searchTerm: string) => void;
  searchTerm: string;
}

export const Search = ({ onSearch, searchTerm }: SearchProps) => {
  const handleSearch = (e: ChangeEvent<HTMLInputElement>) => {
    onSearch(e.target.value);
  };

  const clearSearch = () => {
    onSearch('');
  };

  const renderClearButton = () => {
    if (searchTerm.length === 0) return null;

    return (
      <button className="btn btn-outline-secondary" type="button" onClick={clearSearch}>
        <i className="bi bi-x-circle" />
      </button>
    );
  };

  return (
    <div className="input-group">
      <input
        type="search"
        className="form-control"
        placeholder="Search..."
        value={searchTerm}
        onChange={handleSearch}
      />
      {renderClearButton()}
    </div>
  );
};
