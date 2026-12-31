// Component tests for App input validation, masking, 4-tab workbench, editing, and copy fallback.
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../src/App.jsx';
import { warmServer } from '../src/api/reviewApi.js';

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  delete document.documentElement.dataset.theme;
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
    fireEvent.click(screen.getByRole('button', { name: /review request/i }));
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

    fireEvent.click(screen.getByRole('button', { name: /review request/i }));

    await waitFor(() => {
      expect(screen.getByText('Original message')).toBeInTheDocument();
      expect(screen.getByText(/1 task ready to start/i)).toBeInTheDocument();
      expect(screen.getByRole('tab', { name: /brief/i })).toHaveAttribute('aria-selected', 'true');
    });

    // Done when, Excluded, and clear labels are visible directly in Brief
    expect(screen.getByText('Website for a bakery: To be confirmed')).toBeInTheDocument();
    expect(screen.getByText('Blog')).toBeInTheDocument();
    expect(screen.getAllByText('Client wrote:').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Deliverable')).toBeInTheDocument();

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

  it('fills sample presets and lets users switch all 4 tabs and copy', async () => {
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
    fireEvent.click(screen.getByRole('button', { name: 'Cafe (Hinglish + phone + refusals)' }));
    expect(screen.getByLabelText('Client message').value).toContain('owner@cafe.in');

    fireEvent.click(screen.getByRole('button', { name: 'Try the bakery example' }));
    fireEvent.click(screen.getByRole('button', { name: /review request/i }));
    await waitFor(() => screen.getByRole('tab', { name: /brief/i }));

    fireEvent.click(screen.getByRole('button', { name: 'Brief' }));
    expect(await screen.findByLabelText(/copy manually/i)).toBeInTheDocument();

    // Navigate sequentially via Next buttons across Brief -> Questions -> Blocker map -> Checklist
    fireEvent.click(screen.getByRole('button', { name: /next: see questions to ask/i }));
    expect(screen.getByText('Ordered questions for the client')).toBeInTheDocument();
    expect(screen.getByText('Scope & Features')).toBeInTheDocument();
    expect(screen.getByText('Blocks: Online ordering')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /next: check blocker map/i }));
    expect(screen.getByText(/Can start right now/i)).toBeInTheDocument();
    expect(screen.getByText('How question priority is calculated')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /next: open checklist/i }));
    expect(screen.getByText('0 of 2 checked off')).toBeInTheDocument();
  });

  it('keeps pasted text and shows server wake-up message on network failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Try the bakery example' }));
    fireEvent.click(screen.getByRole('button', { name: /review request/i }));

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
    fireEvent.click(screen.getByRole('button', { name: /review request/i }));
    await waitFor(() => screen.getByRole('tab', { name: /blocker map/i }));

    // Open Blocker map, edit Page layout and navigation, and link Question 1
    fireEvent.click(screen.getByRole('tab', { name: /blocker map/i }));
    fireEvent.click(
      screen.getByRole('button', {
        name: 'Change waiting questions for Page layout and navigation',
      })
    );
    fireEvent.click(
      screen.getByRole('checkbox', { name: /Should online ordering be included\?/i })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));

    // Switch back to Brief and add a manual responsibility point; custom links must persist
    fireEvent.click(screen.getByRole('tab', { name: /brief/i }));
    fireEvent.click(screen.getByRole('button', { name: '+ Add a point' }));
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
    expect(addedPoint.type).toBe('responsibility');
  });

  it('toggles between light mode and dark mode and saves the theme choice', () => {
    render(<App />);
    expect(document.documentElement.dataset.theme).toBe('light');

    const toggleToDark = screen.getByRole('button', { name: 'Switch to dark mode' });
    expect(toggleToDark).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(toggleToDark);
    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(window.localStorage.getItem('briefready-theme')).toBe('dark');

    const toggleToLight = screen.getByRole('button', { name: 'Switch to light mode' });
    expect(toggleToLight).toHaveAttribute('aria-pressed', 'true');

    fireEvent.click(toggleToLight);
    expect(document.documentElement.dataset.theme).toBe('light');
    expect(window.localStorage.getItem('briefready-theme')).toBe('light');
  });

  it('clears stale clipboard fallback text after the brief is edited', async () => {
    const fetchMock = vi.fn().mockImplementation(async (url) => ({
      ok: true,
      json: async () =>
        String(url).endsWith('/api/review')
          ? MOCK_REVIEW_RESPONSE
          : {
              questions: MOCK_REVIEW_RESPONSE.questions,
              work: MOCK_REVIEW_RESPONSE.work,
              checklist: MOCK_REVIEW_RESPONSE.checklist,
              doneWhen: MOCK_REVIEW_RESPONSE.doneWhen,
            },
    }));
    vi.stubGlobal('fetch', fetchMock);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText: vi.fn().mockRejectedValue(new Error('denied')) },
    });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Try the bakery example' }));
    fireEvent.click(screen.getByRole('button', { name: /review request/i }));
    await waitFor(() => screen.getByRole('tab', { name: /brief/i }));

    fireEvent.click(screen.getByRole('button', { name: 'Brief' }));
    expect(await screen.findByLabelText(/copy manually/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '+ Add a point' }));
    fireEvent.change(screen.getByLabelText('New point text'), {
      target: { value: 'Add Instagram link' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));

    expect(screen.queryByLabelText(/copy manually/i)).not.toBeInTheDocument();
  });

  it('asks for confirmation before clearing edits when clicking New request', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({ ok: true, json: async () => MOCK_REVIEW_RESPONSE })
    );

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Try the bakery example' }));
    fireEvent.click(screen.getByRole('button', { name: /review request/i }));
    await waitFor(() => screen.getByRole('button', { name: 'New request' }));

    fireEvent.click(screen.getByRole('button', { name: 'New request' }));
    expect(await screen.findByRole('alertdialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
    expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  });

  it('lets users add tasks and questions directly in Blocker map using shared state', async () => {
    const fetchMock = vi.fn().mockImplementation(async (url) => ({
      ok: true,
      json: async () =>
        String(url).endsWith('/api/review')
          ? MOCK_REVIEW_RESPONSE
          : {
              questions: MOCK_REVIEW_RESPONSE.questions,
              work: MOCK_REVIEW_RESPONSE.work,
              checklist: MOCK_REVIEW_RESPONSE.checklist,
              doneWhen: MOCK_REVIEW_RESPONSE.doneWhen,
            },
    }));
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Try the bakery example' }));
    fireEvent.click(screen.getByRole('button', { name: /review request/i }));
    await waitFor(() => screen.getByRole('tab', { name: /blocker map/i }));

    fireEvent.click(screen.getByRole('tab', { name: /blocker map/i }));

    // Add a task
    fireEvent.click(screen.getByRole('button', { name: '+ Add a task' }));
    fireEvent.change(screen.getByLabelText('New task'), {
      target: { value: 'WhatsApp button' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add task' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));

    // Add a question
    fireEvent.click(screen.getByRole('button', { name: '+ Add a question' }));
    fireEvent.change(screen.getByLabelText('New question'), {
      target: { value: 'What is the target budget?' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add question' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));

    const body = JSON.parse(fetchMock.mock.calls[2][1].body);
    expect(body.points.some((p) => p.text === 'WhatsApp button' && p.type === 'feature')).toBe(
      true
    );
    expect(
      body.points.some((p) => p.text === 'What is the target budget?' && p.label === 'Missing')
    ).toBe(true);
  });

  it('supports quick status dropdown changes and full Edit saves on brief rows', async () => {
    const fetchMock = vi.fn().mockImplementation(async (url) => ({
      ok: true,
      json: async () =>
        String(url).endsWith('/api/review')
          ? MOCK_REVIEW_RESPONSE
          : {
              questions: MOCK_REVIEW_RESPONSE.questions,
              work: MOCK_REVIEW_RESPONSE.work,
              checklist: MOCK_REVIEW_RESPONSE.checklist,
              doneWhen: MOCK_REVIEW_RESPONSE.doneWhen,
            },
    }));
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Try the bakery example' }));
    fireEvent.click(screen.getByRole('button', { name: /review request/i }));
    await waitFor(() => screen.getByLabelText('Status for Online ordering'));

    // Quick dropdown changes label immediately
    fireEvent.change(screen.getByLabelText('Status for Online ordering'), {
      target: { value: 'Confirmed' },
    });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));

    // Edit text and label together
    fireEvent.click(screen.getByRole('button', { name: 'Edit Online ordering' }));
    fireEvent.change(screen.getByLabelText('Edit requirement text'), {
      target: { value: 'Online cake ordering' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    const body = JSON.parse(fetchMock.mock.calls[2][1].body);
    const updated = body.points.find((p) => p.id === 'pt_2');
    expect(updated.text).toBe('Online cake ordering');
    expect(updated.label).toBe('Confirmed');
  });

  it('batches blocker checkbox changes and saves once without mid-edit reordering', async () => {
    const twoQReview = {
      ...MOCK_REVIEW_RESPONSE,
      questions: [
        {
          id: 'q_1',
          pointId: 'pt_2',
          text: 'First question?',
          category: 'other',
          blocks: ['feature_pt_2'],
        },
        {
          id: 'q_2',
          pointId: 'missing_text_writer',
          text: 'Second question?',
          category: 'deadline',
          blocks: [],
        },
      ],
    };
    const fetchMock = vi.fn().mockImplementation(async (url) => ({
      ok: true,
      json: async () =>
        String(url).endsWith('/api/review')
          ? twoQReview
          : {
              questions: [
                { ...twoQReview.questions[1], blocks: ['layout_nav'] },
                { ...twoQReview.questions[0], blocks: ['feature_pt_2', 'layout_nav'] },
              ],
              work: twoQReview.work,
              checklist: twoQReview.checklist,
              doneWhen: twoQReview.doneWhen,
            },
    }));
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Try the bakery example' }));
    fireEvent.click(screen.getByRole('button', { name: /review request/i }));
    await waitFor(() => screen.getByRole('tab', { name: /blocker map/i }));

    fireEvent.click(screen.getByRole('tab', { name: /blocker map/i }));

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Change waiting questions for Page layout and navigation',
      })
    );
    fireEvent.click(screen.getByRole('checkbox', { name: /Second question\?/i }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Change waiting questions for Page layout and navigation',
      })
    );
    fireEvent.click(screen.getByRole('checkbox', { name: /First question\?/i }));
    fireEvent.click(screen.getByRole('checkbox', { name: /Second question\?/i }));
    expect(fetchMock).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));

    const body = JSON.parse(fetchMock.mock.calls[1][1].body);
    expect(body.links).toEqual(
      expect.arrayContaining([
        { questionId: 'q_1', workId: 'feature_pt_2' },
        { questionId: 'q_1', workId: 'layout_nav' },
        { questionId: 'q_2', workId: 'layout_nav' },
      ])
    );
  });

  it('restores email/phone placeholders for clean on-screen display while sending masked text', async () => {
    const maskedReview = {
      mode: 'full',
      notice: '',
      points: [
        {
          id: 'pt_contact',
          type: 'deliverable',
          field: 'pages',
          text: 'Contact via [PHONE_1] or [EMAIL_1]',
          quote: 'Call [PHONE_1] or mail [EMAIL_1].',
          quotes: ['Call [PHONE_1] or mail [EMAIL_1].'],
          label: 'Confirmed',
          source: 'ai',
          needsReview: false,
          reason: '',
        },
      ],
      excluded: [],
      questions: [
        {
          id: 'q_1',
          pointId: 'pt_contact',
          text: 'Should [PHONE_1] or [EMAIL_1] receive inquiries?',
          category: 'scope',
          blocks: [],
        },
      ],
      work: [{ id: 'page_contact', title: 'Contact page', canStart: true }],
      checklist: [
        { id: 'chk_contact', workId: 'page_contact', text: 'Contact page', group: 'ready' },
      ],
      doneWhen: [
        'Contact page is done when it shows Call [PHONE_1] or mail [EMAIL_1] and messages reach [To be confirmed].',
      ],
    };

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => maskedReview,
    });
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Cafe (Hinglish + phone + refusals)' }));
    fireEvent.click(screen.getByRole('button', { name: /review request/i }));

    await waitFor(() => screen.getByText('Contact via 98765-43210 or owner@cafe.in'));
    expect(
      screen.getAllByText(/Call 98765-43210 or mail owner@cafe\.in/).length
    ).toBeGreaterThanOrEqual(2);
    expect(screen.queryByText(/\[PHONE_1\]/)).not.toBeInTheDocument();
    expect(screen.queryByText(/\[EMAIL_1\]/)).not.toBeInTheDocument();

    const sentBody = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(sentBody.maskedText).toContain('[PHONE_1]');
    expect(sentBody.maskedText).toContain('[EMAIL_1]');
    expect(sentBody.maskedText).not.toContain('98765-43210');
    expect(sentBody.maskedText).not.toContain('owner@cafe.in');

    // Copying restores contact details by default, or keeps them masked when toggled on
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Brief' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText.mock.calls[0][0]).toContain('98765-43210');
    expect(writeText.mock.calls[0][0]).not.toContain('[PHONE_1]');

    fireEvent.click(
      screen.getByRole('checkbox', { name: /keep emails & phones masked when copying/i })
    );
    fireEvent.click(screen.getByRole('button', { name: 'Brief' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(2));
    expect(writeText.mock.calls[1][0]).toContain('[PHONE_1]');
    expect(writeText.mock.calls[1][0]).toContain('[EMAIL_1]');
    expect(writeText.mock.calls[1][0]).not.toContain('98765-43210');
    expect(writeText.mock.calls[1][0]).not.toContain('owner@cafe.in');
  });

  it('warmServer pings /api/health quietly and ignores network failures', async () => {
    const fetchMock = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({
      ok: true,
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(warmServer()).resolves.toBeUndefined();
    await expect(warmServer()).resolves.toBeUndefined();

    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(String(fetchMock.mock.calls[0][0])).toMatch(/\/api\/health$/);
  });

  it('distinguishes edited and manually added points from unedited client quotes', async () => {
    const fetchMock = vi.fn().mockImplementation(async (url) => ({
      ok: true,
      json: async () =>
        String(url).endsWith('/api/review')
          ? MOCK_REVIEW_RESPONSE
          : {
              questions: MOCK_REVIEW_RESPONSE.questions,
              work: MOCK_REVIEW_RESPONSE.work,
              checklist: MOCK_REVIEW_RESPONSE.checklist,
              doneWhen: MOCK_REVIEW_RESPONSE.doneWhen,
            },
    }));
    vi.stubGlobal('fetch', fetchMock);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Try the bakery example' }));
    fireEvent.click(screen.getByRole('button', { name: /review request/i }));
    await waitFor(() => screen.getByText('Website for a bakery'));

    // Label-only dropdown change keeps "Client wrote:" without "Edited by you"
    fireEvent.change(screen.getByLabelText('Status for Online ordering'), {
      target: { value: 'Confirmed' },
    });
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(screen.queryByText('Edited by you')).not.toBeInTheDocument();

    // Text edit marks "Edited by you" and relabels the preserved quote
    fireEvent.click(screen.getByRole('button', { name: 'Edit Website for a bakery' }));
    fireEvent.change(screen.getByLabelText('Edit requirement text'), {
      target: { value: 'Website for a bakery with downloadable PDF' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));

    expect(screen.getByText('Edited by you')).toBeInTheDocument();
    expect(screen.getByText('Original client quote:')).toBeInTheDocument();

    // Quote click still highlights the original words in Original message
    fireEvent.click(screen.getByRole('button', { name: /website for our bakery/i }));
    expect(document.querySelector('mark.quote-highlight')?.textContent).toBe(
      'website for our bakery'
    );

    // Manually added point shows "Added by you"
    fireEvent.click(screen.getByRole('button', { name: '+ Add a point' }));
    fireEvent.change(screen.getByLabelText('New point text'), {
      target: { value: 'Add Instagram link' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(4));
    expect(screen.getByText('Added by you')).toBeInTheDocument();

    // Copied text carries the provenance distinction too
    fireEvent.click(screen.getByRole('button', { name: 'Brief' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText.mock.calls[0][0]).toContain(
      '- Website for a bakery with downloadable PDF (Edited by you; original client quote: "website for our bakery")'
    );
    expect(writeText.mock.calls[0][0]).toContain('- Add Instagram link (Added by you)');
  });

  it('requires typing an answer before a Missing item can be marked Confirmed', async () => {
    const fetchMock = vi.fn().mockImplementation(async (url) => ({
      ok: true,
      json: async () =>
        String(url).endsWith('/api/review')
          ? MOCK_REVIEW_RESPONSE
          : {
              questions: MOCK_REVIEW_RESPONSE.questions,
              work: MOCK_REVIEW_RESPONSE.work,
              checklist: MOCK_REVIEW_RESPONSE.checklist,
              doneWhen: MOCK_REVIEW_RESPONSE.doneWhen,
            },
    }));
    vi.stubGlobal('fetch', fetchMock);

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Try the bakery example' }));
    fireEvent.click(screen.getByRole('button', { name: /review request/i }));
    await waitFor(() => screen.getByText('Who writes the website text'));

    // Missing items do not expose a direct quick Confirmed status dropdown
    expect(
      screen.queryByLabelText('Status for Who writes the website text')
    ).not.toBeInTheDocument();

    fireEvent.click(
      screen.getByRole('button', { name: 'Add answer for Who writes the website text' })
    );
    const input = screen.getByLabelText('Edit requirement text');
    expect(input.value).toBe('');
    expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();

    fireEvent.change(input, { target: { value: 'Client will provide the website text' } });
    expect(screen.getByRole('button', { name: 'Save' })).not.toBeDisabled();
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    const body = JSON.parse(fetchMock.mock.calls[1][1].body);
    const answered = body.points.find((p) => p.id === 'missing_text_writer');
    expect(answered.text).toBe('Client will provide the website text');
    expect(answered.label).toBe('Confirmed');
  });

  it('masks new phone numbers typed into edits before /api/recompute and supports editing/deleting questions and copying original request', async () => {
    const fetchMock = vi.fn().mockImplementation(async (url) => ({
      ok: true,
      json: async () =>
        String(url).endsWith('/api/review')
          ? MOCK_REVIEW_RESPONSE
          : {
              questions: MOCK_REVIEW_RESPONSE.questions,
              work: MOCK_REVIEW_RESPONSE.work,
              checklist: MOCK_REVIEW_RESPONSE.checklist,
              doneWhen: MOCK_REVIEW_RESPONSE.doneWhen,
            },
    }));
    vi.stubGlobal('fetch', fetchMock);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Try the bakery example' }));
    fireEvent.click(screen.getByRole('button', { name: /review request/i }));
    await waitFor(() => screen.getByText('Website for a bakery'));

    // Add a manual point containing a phone number; server must receive masked token
    fireEvent.click(screen.getByRole('button', { name: '+ Add a point' }));
    fireEvent.change(screen.getByLabelText('New point text'), {
      target: { value: 'Call 98765-43210 for menu updates' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));

    const recomputeBody = JSON.parse(fetchMock.mock.calls[1][1].body);
    const addedPoint = recomputeBody.points[recomputeBody.points.length - 1];
    expect(addedPoint.text).toBe('Call [PHONE_1] for menu updates');
    expect(addedPoint.text).not.toContain('98765-43210');
    expect(screen.getByText('Call 98765-43210 for menu updates')).toBeInTheDocument();

    // Copied Everything includes ORIGINAL REQUEST
    fireEvent.click(screen.getByRole('button', { name: 'Everything' }));
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText.mock.calls[0][0]).toContain('ORIGINAL REQUEST');
    expect(writeText.mock.calls[0][0]).toContain('website for our bakery');

    // Switch to Questions tab: verify no duplicate "Unlocks:" label, edit a question, and delete a question
    fireEvent.click(screen.getByRole('tab', { name: /questions/i }));
    expect(screen.queryByText('Unlocks:')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Edit question 1' }));
    fireEvent.change(screen.getByLabelText('Edit question text'), {
      target: { value: 'Do you want online ordering in Phase 1?' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    const qEditBody = JSON.parse(fetchMock.mock.calls[2][1].body);
    expect(
      qEditBody.points.some((p) => p.questionText === 'Do you want online ordering in Phase 1?')
    ).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Edit question 1' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(4));
    const qDeleteBody = JSON.parse(fetchMock.mock.calls[3][1].body);
    expect(qDeleteBody.points.some((p) => p.questionDismissed === true)).toBe(true);
  });
});
