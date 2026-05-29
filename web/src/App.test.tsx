import { render, screen, act } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import App from './App.js';

vi.mock('./api.js', () => ({ api: {
  info: () => Promise.resolve({ root: '~/notepod' }),
  list: () => Promise.resolve([]), get: vi.fn(), create: vi.fn(), update: vi.fn(),
}}));

describe('App shell', () => {
  it('renders top bar with NierPod brand and storage path', async () => {
    render(<App />);
    await act(async () => {}); // flush the loadList promise from useEffect
    expect(screen.getByText('Nier')).toBeInTheDocument();
    expect(screen.getByText('Pod')).toBeInTheDocument();
    expect(screen.getByText(/存储路径/)).toBeInTheDocument();
  });
});
