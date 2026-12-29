// Component tests for App input validation, privacy masking on submit, editing, and copy fallback.
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../src/App.jsx';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const MOCK_REVIEW_RESPONSE = {
  mode: 'full',
  notice: '',
  points: [
    {
      id: 'pt_1',
      type: 'deliverable',
      field: 'business',
      text: 'Website for a bakery',
      quote: 'website for our bakery',
      quotes: ['website for our bakery'],
      label: 'Confirmed',
      source: 'ai',
      needsReview: false,
      reason: '',
    },
    {
      id: 'pt_2',
      type: 'feature',
      field: 'feature',
      text: 'Online ordering',
      quote: 'online ordering',
      quotes: ['online ordering'],
      label: 'Unclear',
      source: 'ai',
      needsReview: false,
      reason: 'Hedged wording ("maybe") in the same clause.',
    },
    {
      id: 'missing_text_writer',
      type: 'responsibility',
      field: 'text_writer',
      text: 'Who writes the website text',
      quote: '',
      label: 'Missing',
      source: 'rule',
      needsReview: false,
      reason: 'Not mentioned in the client message.',
    },
  ],
  excluded: [{ id: 'ex_1', text: 'Blog', quote: 'no blog', reason: 'Clearly refused.' }],
  questions: [
    {
      id: 'q_pt_2',
      pointId: 'pt_2',
      text: 'Should online ordering be included?',
      category: 'scope',
      blocks: ['feature_pt_2'],
    },
  ],
  work: [
    { id: 'layout_nav', title: 'Page layout and navigation', canStart: true },
    { id: 'feature_pt_2', title: 'Online ordering', canStart: false },
  ],
  checklist: [
    {
      id: 'chk_layout_nav',
      workId: 'layout_nav',
      text: 'Page layout and navigation',
      group: 'ready',
      blockedBy: [],
    },
    {
      id: 'chk_feature_pt_2',
      workId: 'feature_pt_2',
      text: 'Online ordering',
      group: 'waiting',
      blockedBy: ['Should online ordering be included?'],
    },
  ],
  doneWhen: ['Website for a bakery: To be confirmed'],
};

describe('App UI flow', () => {
  it('shows privacy warnings, rejects empty input, and never sends raw email/phone', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => MOCK_REVIEW_RESPONSE,
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);

    expect(
      screen.getByText('Names and addresses are not hidden. Check before sending.')
    ).toBeInTheDocument();
    expect(
      screen.getByText('Prototype on a free AI tier: use made-up requests only.')
    ).toBeInTheDocument();

    // Reject empty input
    fireEvent.click(screen.getByRole('button', { name: 'Review request' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/paste a client message/i);
    expect(fetchMock).not.toHaveBeenCalled();

    // Paste text containing real email and phone
    const textarea = screen.getByLabelText('Client message');
    fireEvent.change(textarea, {
      target: {
        value:
          'Need a website for our bakery. Email me@bakery.in or call 98765-43210. Maybe online ordering. No blog.',
      },
    });
    expect(screen.getAllByText('[EMAIL_1]').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('[PHONE_1]').length).toBeGreaterThanOrEqual(1);

    fireEvent.click(screen.getByRole('button', { name: 'Review request' }));

    await waitFor(() => {
      expect(screen.getByText('Original message')).toBeInTheDocument();
    });

    // Verify ONLY maskedText left the browser
    const sentBody = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sentBody.maskedText).toContain('[EMAIL_1]');
    expect(sentBody.maskedText).toContain('[PHONE_1]');
    expect(sentBody.maskedText).not.toContain('me@bakery.in');
    expect(sentBody.maskedText).not.toContain('98765-43210');

    // Click quote to highlight in original message
    fireEvent.click(screen.getByRole('button', { name: /website for our bakery/i }));
    const mark = document.querySelector('mark.quote-highlight');
    expect(mark).not.toBeNull();
    expect(mark.textContent).toBe('website for our bakery');
  });

  it('opens clipboard fallback textarea when clipboard API is blocked', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => MOCK_REVIEW_RESPONSE,
      })
    );
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
    });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Try the bakery example' }));
    fireEvent.click(screen.getByRole('button', { name: 'Review request' }));
    await waitFor(() => screen.getByRole('button', { name: 'Brief' }));

    fireEvent.click(screen.getByRole('button', { name: 'Brief' }));
    expect(await screen.findByLabelText(/copy manually/i)).toBeInTheDocument();
  });

  it('keeps pasted text and shows server wake-up message on network failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Try the bakery example' }));
    fireEvent.click(screen.getByRole('button', { name: 'Review request' }));

    expect(await screen.findByText(/waking the server/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.getByLabelText('Client message').value).toContain('bakery');
  });

  it('preserves custom blocker links across brief edits and infers field for manual points', async () => {
    const fetchMock = vi.fn().mockImplementation(async (url, init) => {
      if (String(url).endsWith('/api/review')) {
        return { ok: true, json: async () => MOCK_REVIEW_RESPONSE };
      }
      const body = JSON.parse(init.body);
      const addedLinks = Array.isArray(body.links) ? body.links : [];
      return {
        ok: true,
        json: async () => ({
          questions: MOCK_REVIEW_RESPONSE.questions.map((q) => ({
            ...q,
            blocks: addedLinks.filter((l) => l.questionId === q.id).map((l) => l.workId),
          })),
          work: MOCK_REVIEW_RESPONSE.work,
          checklist: MOCK_REVIEW_RESPONSE.checklist,
          doneWhen: MOCK_REVIEW_RESPONSE.doneWhen,
        }),
      };
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Try the bakery example' }));
    fireEvent.click(screen.getByRole('button', { name: 'Review request' }));
    await waitFor(() => screen.getByRole('tab', { name: 'Blocker map' }));

    // Add a custom blocker link in the Blocker map tab
    fireEvent.click(screen.getByRole('tab', { name: 'Blocker map' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add link' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));

    // Switch back to Brief and add a manual responsibility point
    fireEvent.click(screen.getByRole('tab', { name: 'Brief' }));
    fireEvent.change(screen.getByLabelText('New point text'), {
      target: { value: 'Client will write the text' },
    });
    fireEvent.change(screen.getByLabelText('Point type'), {
      target: { value: 'responsibility' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    const thirdBody = JSON.parse(fetchMock.mock.calls[2][1].body);
    expect(Array.isArray(thirdBody.links)).toBe(true);
    expect(thirdBody.links).toEqual(
      expect.arrayContaining([
        { questionId: 'q_pt_2', workId: 'feature_pt_2' },
        { questionId: 'q_pt_2', workId: 'layout_nav' },
      ])
    );
    const addedPoint = thirdBody.points.find((p) => p.text === 'Client will write the text');
    expect(addedPoint.field).toBe('text_writer');
  });
});
