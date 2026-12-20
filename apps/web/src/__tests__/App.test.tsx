import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import App from '../App';

describe('App', () => {
  it('renders login screen with demo option and permanent medical disclaimer', () => {
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/login']}>
          <App />
        </MemoryRouter>
      </QueryClientProvider>,
    );
    expect(screen.getByText('SaltSafe')).toBeInTheDocument();
    expect(screen.getByText(/Sign in to SaltSafe/i)).toBeInTheDocument();
    expect(
      screen.getByText(/SaltSafe is a safety aid, not medical advice\./i),
    ).toBeInTheDocument();
  });
});
