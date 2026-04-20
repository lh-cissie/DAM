import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { vi } from 'vitest';
import ChildAssetList from '../ChildAssetList';

const makeItems = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: i + 1, name: `Item ${i + 1}`, description: 'desc', entityType: 'SERVICE',
  }));

it('renders card grid when items <= 6', () => {
  render(
    <MemoryRouter>
      <ChildAssetList title="服务列表" items={makeItems(6)} onNavigate={vi.fn()} onCreateSuccess={vi.fn()} createType="SERVICE" parentId={1} />
    </MemoryRouter>
  );
  expect(screen.getByText('服务列表（6）')).toBeInTheDocument();
  expect(screen.getByTestId('child-asset-grid')).toBeInTheDocument();
});

it('renders table when items > 6', () => {
  render(
    <MemoryRouter>
      <ChildAssetList title="服务列表" items={makeItems(7)} onNavigate={vi.fn()} onCreateSuccess={vi.fn()} createType="SERVICE" parentId={1} />
    </MemoryRouter>
  );
  expect(screen.getByRole('table')).toBeInTheDocument();
});
