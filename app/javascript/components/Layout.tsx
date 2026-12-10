import type { PropsWithChildren } from 'react';
import { NavLink } from 'react-router-dom';
import { useApi, type SyncState as ApiSyncState } from '../contexts/ApiContext';

const getSyncIconClass = (syncState: ApiSyncState): string => {
  if (syncState.isSyncing) {
    return 'bi-circle-fill text-warning';
  }
  if (syncState.isError) {
    return 'bi-circle-fill text-danger';
  }
  return 'bi-circle-fill text-success';
};

const SyncState = () => {
  const { syncState } = useApi();
  const icon = getSyncIconClass(syncState);

  return (
    <div className="sync-state d-flex justify-content-center">
      <i className={`bi ${icon}`} />
    </div>
  );
};

export const Layout = ({ children }: PropsWithChildren) => {
  return (
    <div>
      <SyncState />
      <nav className="navbar navbar-expand bg-body-tertiary">
        <div className="container-fluid">
          <ul className="navbar-nav text-center d-flex justify-content-center">
            <li className="nav-item">
              <NavLink to="/list" className="nav-link">
                Items
              </NavLink>
            </li>
            <li className="nav-item">
              <NavLink to="/shop" className="nav-link">
                Shopping List
              </NavLink>
            </li>
          </ul>
        </div>
      </nav>

      <main>{children}</main>
    </div>
  );
};
