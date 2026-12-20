import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AlertsPage } from '../pages/AlertsPage';

describe('AlertsPage', () => {
  it('renders alerts, switches language to Tamil, and triggers Web Speech TTS Listen button', async () => {
    const speakMock = vi.fn();
    const cancelMock = vi.fn();
    Object.defineProperty(window, 'speechSynthesis', {
      value: { speak: speakMock, cancel: cancelMock },
      configurable: true,
    });
    (globalThis as unknown as { SpeechSynthesisUtterance: unknown }).SpeechSynthesisUtterance =
      vi.fn().mockImplementation((text: string) => ({ text, lang: '', rate: 1 }));

    const sampleAlertsEn = [
      {
        id: 'a1',
        familyMemberId: 'm1',
        alertType: 'duplicate',
        severity: 'major',
        isDemoData: true,
        createdAt: '2026-01-01T00:00:00Z',
        title: 'Duplicate Ingredient: Paracetamol',
        ingredients: ['Paracetamol'],
        brands: ['Dolo 650', 'Combiflam'],
        totalStrength: '975mg',
        summary: 'Paracetamol appears in two brands.',
        source: 'Deterministic SaltSafe Ingredient Duplication Check',
        explanations: {
          en: 'Dolo 650 and Combiflam both contain Paracetamol. Please confirm with your doctor or pharmacist.',
        },
      },
    ];

    const sampleAlertsTa = [
      {
        ...sampleAlertsEn[0],
        explanations: {
          ...sampleAlertsEn[0].explanations,
          ta: 'கவனம்: Dolo 650, Combiflam ஆகிய மருந்துகளில் Paracetamol உள்ளது. Please confirm with your doctor or pharmacist.',
        },
      },
    ];

    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        if (url.includes('/family/members/m1')) {
          return new Response(JSON.stringify({ id: 'm1', name: 'Amma' }), { status: 200 });
        }
        if (url.includes('/check/m1/alerts')) {
          return new Response(JSON.stringify(sampleAlertsEn), { status: 200 });
        }
        if (url.includes('/explain/m1')) {
          return new Response(JSON.stringify({ alerts: sampleAlertsTa }), { status: 200 });
        }
        return new Response('{}', { status: 200 });
      }),
    );

    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/members/m1/alerts']}>
          <Routes>
            <Route path="/members/:memberId/alerts" element={<AlertsPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    await waitFor(() => {
      expect(screen.getByText(/Duplicate Ingredient: Paracetamol/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'தமிழ்' }));
    await waitFor(() => {
      expect(screen.getByText(/கவனம்:/)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /Listen/i }));
    expect(speakMock).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});
