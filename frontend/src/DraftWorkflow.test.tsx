import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import AttentionList from './components/AttentionList';
import { requestDraft } from './api';
import type { AttentionItem, Draft, Message } from './types';

vi.mock('./api', () => ({
  requestDraft: vi.fn(),
}));

const message: Message = {
  message_id: 'M-draft',
  category: 'delivery',
  is_urgent: true,
  order_ref: null,
  duplicate_of: null,
  customer_id: 'C-draft',
  channel: 'email',
  received_at: '2026-10-24T05:30:00Z',
  answered_at: null,
  subject: 'سفارش نرسیده',
  body: 'سفارشم نرسیده است',
  severity: 'high',
  severity_hint: 'high',
};

const item: AttentionItem = {
  message,
  business_minutes_left: -20,
  is_urgent: true,
};

function renderList() {
  return render(
    <AttentionList
      items={[item]}
      now={new Date('2026-10-24T07:30:00Z')}
    />,
  );
}

afterEach(() => {
  vi.clearAllMocks();
});

describe('draft reply workflow', () => {
  it('requests a draft only on click, lets the user edit it, and copies without sending', async () => {
    const response: Draft = {
      message_id: message.message_id,
      draft: 'متوجه مشکل شما شدیم.',
      language: 'fa',
      blocked: false,
      warnings: [],
    };
    vi.mocked(requestDraft).mockResolvedValue(response);
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    });

    renderList();

    expect(requestDraft).not.toHaveBeenCalled();
    fireEvent.click(screen.getByTestId('draft-button'));

    const textarea = await screen.findByTestId('draft-text');
    expect(requestDraft).toHaveBeenCalledTimes(1);
    expect(requestDraft).toHaveBeenCalledWith({
      message_id: 'M-draft',
      customer_id: 'C-draft',
      subject: 'سفارش نرسیده',
      body: 'سفارشم نرسیده است',
    });

    fireEvent.change(textarea, { target: { value: 'متن ویرایش‌شده' } });
    await act(async () => {
      fireEvent.click(screen.getByTestId('draft-approve'));
      await Promise.resolve();
    });

    expect(writeText).toHaveBeenCalledWith('متن ویرایش‌شده');
    expect(screen.getByRole('status')).toHaveTextContent('پیامی ارسال نشده است');
    expect(requestDraft).toHaveBeenCalledTimes(1);
  });

  it('shows a warning and no editable draft when the backend blocks a reply', async () => {
    vi.mocked(requestDraft).mockResolvedValue({
      message_id: message.message_id,
      draft: '',
      language: 'fa',
      blocked: true,
      warnings: ['تهیهٔ یک پاسخ امن ممکن نشد.'],
    });

    renderList();
    fireEvent.click(screen.getByTestId('draft-button'));

    expect(await screen.findByTestId('draft-warning')).toHaveTextContent(
      'تهیهٔ یک پاسخ امن ممکن نشد.',
    );
    expect(screen.queryByTestId('draft-text')).not.toBeInTheDocument();
    expect(screen.queryByTestId('draft-approve')).not.toBeInTheDocument();
  });

  it('shows a warning when the draft API request fails', async () => {
    vi.mocked(requestDraft).mockRejectedValue(new Error('اتصال برقرار نشد'));

    renderList();
    fireEvent.click(screen.getByTestId('draft-button'));

    expect(await screen.findByTestId('draft-warning')).toHaveTextContent(
      'اتصال برقرار نشد',
    );
  });

  it('disables only the button for each message whose draft is being generated', async () => {
    let resolveFirst!: (draft: Draft) => void;
    let resolveSecond!: (draft: Draft) => void;
    const firstRequest = new Promise<Draft>((resolve) => {
      resolveFirst = resolve;
    });
    const secondRequest = new Promise<Draft>((resolve) => {
      resolveSecond = resolve;
    });
    const secondMessage: Message = {
      ...message,
      message_id: 'M-draft-2',
      customer_id: 'C-draft-2',
    };
    vi.mocked(requestDraft).mockImplementation(({ message_id }) =>
      message_id === message.message_id ? firstRequest : secondRequest,
    );

    render(
      <AttentionList
        items={[
          item,
          {
            ...item,
            message: secondMessage,
          },
        ]}
        now={new Date('2026-10-24T07:30:00Z')}
      />,
    );

    const [firstButton, secondButton] = screen.getAllByTestId('draft-button');
    fireEvent.click(firstButton);

    expect(firstButton).toBeDisabled();
    expect(secondButton).toBeEnabled();

    fireEvent.click(secondButton);
    expect(firstButton).toBeDisabled();
    expect(secondButton).toBeDisabled();

    await act(async () => {
      resolveFirst({
        message_id: message.message_id,
        draft: 'متوجه مشکل شما شدیم.',
        language: 'fa',
        blocked: false,
        warnings: [],
      });
      await firstRequest;
    });

    expect(firstButton).toBeEnabled();
    expect(secondButton).toBeDisabled();

    await act(async () => {
      resolveSecond({
        message_id: secondMessage.message_id,
        draft: 'متوجه مشکل شما شدیم.',
        language: 'fa',
        blocked: false,
        warnings: [],
      });
      await secondRequest;
    });

    expect(secondButton).toBeEnabled();
    expect(screen.getAllByTestId('draft-text')).toHaveLength(2);
  });
});
