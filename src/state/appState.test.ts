import { expect, it } from 'vitest';
import { createAppState } from './appState';

it('mỗi lần gọi tạo trạng thái mới, không chia sẻ object lồng bên trong', () => {
  const a = createAppState();
  const b = createAppState();
  a.hand.y = 1;
  a.rotation.y = 2;
  expect(b).toEqual({
    mode: 'TREE',
    focusTarget: null,
    hand: { detected: false, y: 0 },
    spinVelocity: 0,
    pendingTurn: 0,
    rotation: { x: 0, y: 0 },
    userControllingCamera: false,
  });
});
