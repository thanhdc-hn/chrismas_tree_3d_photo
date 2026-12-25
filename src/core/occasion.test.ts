import { describe, expect, it } from 'vitest';
import { countdownFor, createOccasion, occasionParam, parseOccasion, upcomingYear } from './occasion';

const parse = (query: string) => parseOccasion(new URLSearchParams(query));

describe('parseOccasion', () => {
  it.each([
    ['', { kind: 'christmas' }],
    ['year=2027', { kind: 'newYear', year: 2027 }],
    ['lunar=2027', { kind: 'lunar', year: 2027 }],
    ['age=25', { kind: 'birthday', age: 25 }],
    ['age=', { kind: 'birthday', age: null }],
    ['year=2027&age=25', { kind: 'birthday', age: 25 }],
  ])('%s', (query, occasion) => {
    expect(parse(query)).toEqual(occasion);
  });

  it.each(['year=', 'year=0999', 'year=20270', 'year=-2027', 'year=abcd', 'lunar=1899', 'lunar=2200', 'age=0', 'age=151', 'age=2.5'])(
    '%s không hợp lệ thì là Giáng sinh',
    (query) => {
      expect(parse(query)).toEqual({ kind: 'christmas' });
    },
  );
});

it('occasionParam đọc lại được bằng parseOccasion', () => {
  for (const query of ['year=2027', 'lunar=2027', 'age=25', 'age=']) {
    const [name, value] = occasionParam(parse(query))!;
    expect(`${name}=${value}`).toBe(query);
  }
  expect(occasionParam({ kind: 'christmas' })).toBeNull();
});

it('createOccasion bỏ khoảng trắng thừa', () => {
  expect(createOccasion('lunar', ' 2027 ')).toEqual({ kind: 'lunar', year: 2027 });
});

it('upcomingYear: trước Tết là năm nay, sau Tết là năm sau', () => {
  expect(upcomingYear('lunar', new Date(2027, 1, 1).getTime())).toBe(2027);
  expect(upcomingYear('lunar', new Date(2027, 1, 7).getTime())).toBe(2028);
  expect(upcomingYear('newYear', new Date(2026, 11, 25).getTime())).toBe(2027);
});

it('countdownFor đếm tới 0 giờ theo giờ địa phương', () => {
  expect(countdownFor(parse('year=2027'))).toEqual({ label: '2027', target: new Date(2027, 0, 1).getTime() });
  expect(countdownFor(parse('lunar=2027'))).toEqual({ label: 'Lunar New Year', target: new Date(2027, 1, 6).getTime() });
  expect(countdownFor(parse('age=25'))).toBeNull();
});
