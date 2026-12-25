import { describe, expect, it } from 'vitest';
import { parseGreeting, wrapText } from './greeting';

describe('parseGreeting', () => {
  it('giữ tiếng Việt, gộp khoảng trắng và xuống dòng', () => {
    expect(parseGreeting(' Lan ', 'Chúc mừng\n\n  năm mới 🎆')).toEqual({ to: 'Lan', message: 'Chúc mừng năm mới 🎆' });
  });

  it('chỉ cần một trong hai; thiếu cả hai thì trả null', () => {
    expect(parseGreeting('Lan', null)).toEqual({ to: 'Lan', message: '' });
    expect(parseGreeting(null, 'Hi')).toEqual({ to: '', message: 'Hi' });
    expect(parseGreeting(' ', null)).toBeNull();
  });

  it('cắt chuỗi quá dài mà không cắt đôi emoji', () => {
    const greeting = parseGreeting('🎄'.repeat(60), 'a'.repeat(500));
    expect(greeting).toEqual({ to: '🎄'.repeat(40), message: 'a'.repeat(200) });
  });
});

describe('wrapText', () => {
  const wrap = (text: string, width: number) => wrapText(text, width, (line) => line.length);

  it('ngắt giữa các từ, từ quá dài đứng riêng một dòng', () => {
    expect(wrap('một hai ba bốn', 7)).toEqual(['một hai', 'ba bốn']);
    expect(wrap('a dàidàidàidài b', 5)).toEqual(['a', 'dàidàidàidài', 'b']);
  });

  it('chuỗi rỗng không có dòng nào', () => {
    expect(wrap('', 5)).toEqual([]);
  });
});
