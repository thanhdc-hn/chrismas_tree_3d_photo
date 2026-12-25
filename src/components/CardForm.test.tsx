import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { CardForm } from './CardForm';

const field = (label: string) => screen.getByLabelText(label) as HTMLInputElement;
const type = (label: string, value: string) => fireEvent.change(field(label), { target: { value } });
const copyButton = () => document.getElementById('card-copy') as HTMLButtonElement;
const clickCopy = () => act(async () => copyButton().click());

let writeText: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.useFakeTimers();
  writeText = vi.fn(async () => {});
  vi.stubGlobal('navigator', { clipboard: { writeText } });
  window.history.replaceState(null, '', '/create/');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('copy đúng link đang hiện, báo Copied rồi trở lại', async () => {
  render(<CardForm />);
  type('Occasion', 'newYear');
  type('Year', '2027');
  type('Name', 'Lan');
  type('Message', 'Chúc mừng năm mới');
  await clickCopy();

  const link = writeText.mock.calls[0][0] as string;
  expect(link).toBe(field('Link').value);
  expect(document.getElementById('card-preview')?.getAttribute('href')).toBe(link);
  expect(Object.fromEntries(new URL(link).searchParams)).toEqual({ to: 'Lan', msg: 'Chúc mừng năm mới', year: '2027' });

  expect(copyButton().textContent).toBe('Copied');
  act(() => void vi.advanceTimersByTime(1600));
  expect(copyButton().textContent).toBe('Copy Link');
});

it('năm gõ dở thì báo lỗi, không cho copy và xem thử', async () => {
  render(<CardForm />);
  type('Occasion', 'newYear');
  type('Year', '202');
  expect(screen.getByText(/four-digit year/)).toBeTruthy();
  expect(copyButton().disabled).toBe(true);
  expect(document.getElementById('card-preview')).toBeNull();
  fireEvent.submit(document.getElementById('card-form')!);
  expect(writeText).not.toHaveBeenCalled();

  type('Year', '2027');
  expect(copyButton().disabled).toBe(false);
});

it('đổi dịp thì đổi ô số; năm điền sẵn, tuổi được để trống', () => {
  vi.setSystemTime(new Date(2027, 0, 10));
  render(<CardForm />);
  expect(screen.queryByLabelText('Year')).toBeNull();

  type('Occasion', 'newYear');
  expect(field('Year').value).toBe('2028');
  type('Occasion', 'lunar');
  expect(field('Year').value).toBe('2027');
  expect(new URL(field('Link').value).search).toBe('?lunar=2027');

  type('Occasion', 'birthday');
  expect(new URL(field('Link').value).search).toBe('?age=');
  type('Age', '25');
  expect(new URL(field('Link').value).search).toBe('?age=25');

  type('Occasion', 'christmas');
  expect(new URL(field('Link').value).search).toBe('');
});

it('trình duyệt chặn copy thì chọn sẵn link và báo cho người dùng', async () => {
  writeText.mockRejectedValue(new Error('denied'));
  render(<CardForm />);
  type('Name', 'Lan');
  await clickCopy();
  expect(screen.getByRole('status').textContent).toContain('Could not copy');
  const input = field('Link');
  expect(input.value.slice(input.selectionStart!, input.selectionEnd!)).toBe(input.value);
});

it('mở từ một dịp thì chọn sẵn dịp đó', () => {
  window.history.replaceState(null, '', '/create/?age=25');
  render(<CardForm />);
  expect(field('Occasion').value).toBe('birthday');
  expect(field('Age').value).toBe('25');
});
