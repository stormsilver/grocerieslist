import type { PropsWithChildren } from 'react';

export const PageHeader = ({ children }: PropsWithChildren) => {
  return (
    <div className="page-header container-fluid">
      <div className="row">{children}</div>
    </div>
  );
};
