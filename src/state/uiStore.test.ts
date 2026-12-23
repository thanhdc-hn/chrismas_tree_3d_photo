import { describe, expect, it, vi } from 'vitest';
import { createUiStore } from './uiStore';

describe('uiStore', () => {
  it('cập nhật trạng thái và thông báo cho listener', () => {
    const store = createUiStore();
    const listener = vi.fn();
    store.subscribe(listener);

    store.setStatus('xin chào');
    store.setDebug('size 0.1');
    store.patch({ uiHidden: true, debugVisible: true });

    expect(store.getState()).toMatchObject({
      status: 'xin chào',
      debug: 'size 0.1',
      uiHidden: true,
      debugVisible: true,
    });
    expect(listener).toHaveBeenCalledTimes(3);
  });

  it('không thông báo và giữ nguyên snapshot khi giá trị không đổi', () => {
    const store = createUiStore({ status: 'a' });
    const listener = vi.fn();
    store.subscribe(listener);
    const before = store.getState();

    store.setStatus('a');
    store.patch({ ...before });
    store.patch({});

    expect(listener).not.toHaveBeenCalled();
    expect(store.getState()).toBe(before);
  });

  it('không sửa snapshot cũ khi trạng thái đổi', () => {
    const store = createUiStore({ status: 'a' });
    const before = store.getState();
    store.setStatus('b');
    expect(before.status).toBe('a');
    expect(store.getState()).not.toBe(before);
  });

  it('ngừng thông báo sau khi hủy đăng ký', () => {
    const store = createUiStore();
    const listener = vi.fn();
    const unsubscribe = store.subscribe(listener);
    unsubscribe();
    store.setStatus('mới');
    expect(listener).not.toHaveBeenCalled();
  });

  it('các kho độc lập với nhau', () => {
    const a = createUiStore();
    const b = createUiStore();
    a.patch({ uiHidden: true });
    expect(b.getState().uiHidden).toBe(false);
  });
});
