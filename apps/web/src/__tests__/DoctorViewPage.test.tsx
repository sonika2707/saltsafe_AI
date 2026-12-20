import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { DoctorViewPage } from '../pages/DoctorViewPage';

describe('DoctorViewPage', () => {
  it('displays read-only medicines, alerts, and expiry without requiring login', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            shareId: 's1',
            profileLabel: 'Shared Family Member',
            expiresAt: '2026-12-17T12:00:00Z',
            disclaimer: 'SaltSafe is a safety aid, not medical advice.',
            isDemoData: true,
            medicines: [
              {
                id: 'm1',
                brandName: 'Dolo 650',
                dosageForm: 'Tablet',
                salts: [{ ingredient: 'Paracetamol', strength: '650mg', numericValue: 650, unit: 'mg' }],
                isDemoData: true,
              },
            ],
            alerts: [
              {
                id: 'a1',
                alertType: 'duplicate',
                severity: 'major',
                title: 'Duplicate Ingredient: Paracetamol',
                ingredients: ['Paracetamol'],
                brands: ['Dolo 650', 'Combiflam'],
                totalStrength: '975mg',
                summary: 'Duplicate paracetamol',
                source: 'Deterministic check',
                explanations: {},
              },
            ],
          }),
          { status: 200 },
        ),
      ),
    );

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/shared/sampletoken123']}>
          <Routes>
            <Route path="/shared/:token" element={<DoctorViewPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Clinician Read-Only Summary/i)).toBeInTheDocument();
    });
    expect(screen.getByText('Dolo 650')).toBeInTheDocument();
    expect(screen.getByText(/Duplicate Ingredient: Paracetamol/i)).toBeInTheDocument();
    expect(screen.getByText(/Link expires:/i)).toBeInTheDocument();
    vi.unstubAllGlobals();
  });
});
