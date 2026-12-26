import { act, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from './App';

const mocks = vi.hoisted(() => ({
  controllers: [] as any[],
  gestures: [] as any[],
  failWebGL: false,
}));

vi.mock('./three/SceneController', () => ({
  SceneController: class {
    canvas = document.createElement('canvas');
    photos = { addFiles: vi.fn() };
    pickRandomPhoto = vi.fn((): any => 'random');
    pickAdjacentPhoto = vi.fn((step: number): any => (step > 0 ? 'next' : 'previous'));
    saveImage = vi.fn(async () => true);
    celebrate = vi.fn();
    blowCandles = vi.fn(() => true);
    lightCandles = vi.fn();
    dispose = vi.fn(() => this.canvas.remove());
    constructor(
      container: HTMLElement,
      readonly deps: any,
    ) {
      if (mocks.failWebGL) throw new Error('no WebGL');
      container.append(this.canvas);
      mocks.controllers.push(this);
    }
  },
}));
vi.mock('./services/GestureService', () => ({
  GestureService: class {
    loadModel = vi.fn(async () => true);
    startCamera = vi.fn(async () => true);
    dispose = vi.fn();
    constructor(readonly deps: any) {
      mocks.gestures.push(this);
    }
  },
}));

vi.mock('./services/HandOverlay', () => ({ HandOverlay: class {} }));

const SEEN_KEY = 'grand-luxury-tree:onboarded';
const setUrl = (query: string) => window.history.replaceState(null, '', `/${query}`);
const byId = (id: string) => document.getElementById(id);
const live = (list: any[]) => list.filter((item) => !item.dispose.mock.calls.length);
const appState = () => live(mocks.controllers)[0].deps.appState;
const ui = () => live(mocks.gestures)[0].deps.ui;
const press = (key: string, target: Element = document.body, extra = {}) =>
  fireEvent.keyDown(target, { key, ...extra });

beforeEach(() => {
  mocks.controllers.length = 0;
  mocks.gestures.length = 0;
  mocks.failWebGL = false;
  localStorage.clear();
  setUrl('');
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('vòng đời', () => {
  it('StrictMode chỉ để lại một scene, một canvas và một GestureService', () => {
    localStorage.setItem(SEEN_KEY, '1');
    const { unmount } = render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    expect(mocks.controllers).toHaveLength(2);
    expect(live(mocks.controllers)).toHaveLength(1);
    expect(live(mocks.gestures)).toHaveLength(1);
    expect(document.querySelectorAll('#canvas-container canvas')).toHaveLength(1);
    expect(live(mocks.gestures)[0].startCamera).toHaveBeenCalledTimes(1);
    expect(live(mocks.gestures)[0].startCamera.mock.calls[0][0]).toBe(byId('webcam'));

    unmount();
    expect(live(mocks.controllers)).toHaveLength(0);
    expect(live(mocks.gestures)).toHaveLength(0);
    expect(document.querySelectorAll('canvas')).toHaveLength(0);
  });

  it('nút Save dùng scene còn sống sau StrictMode', async () => {
    render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
    await act(async () => byId('save-btn')?.click());
    expect(mocks.controllers[0].saveImage).not.toHaveBeenCalled();
    expect(mocks.controllers[1].saveImage).toHaveBeenCalledTimes(1);
  });

  it('unmount gỡ listener bàn phím và class trên body', () => {
    const { unmount } = render(<App />);
    const state = appState();
    press('h');
    expect(document.body.className).toBe('ui-hidden-all');
    unmount();
    expect(document.body.className).toBe('');
    press('s');
    expect(state.mode).toBe('TREE');
  });

  it('không có WebGL thì giao diện vẫn còn', () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.failWebGL = true;
    render(<App />);
    expect(screen.getByText('Merry Christmas')).toBeTruthy();
    expect(byId('status-info')?.textContent).toBe('This browser does not support WebGL');
    expect(mocks.gestures).toHaveLength(0);
  });
});

describe('Loader', () => {
  it('mờ dần rồi bị gỡ sau 800 ms', () => {
    vi.useFakeTimers();
    render(<App />);
    expect(byId('loader')?.style.opacity).toBe('0');
    act(() => void vi.advanceTimersByTime(799));
    expect(byId('loader')).not.toBeNull();
    act(() => void vi.advanceTimersByTime(1));
    expect(byId('loader')).toBeNull();
  });
});

describe('SaveButton', () => {
  const button = () => byId('save-btn') as HTMLButtonElement;

  it.each([
    ['thành công', async () => true, 'Saved'],
    ['trả về false', async () => false, 'Failed'],
    ['ném lỗi', async () => Promise.reject(new Error('lỗi')), 'Failed'],
  ])('%s', async (_name, saveImage, label) => {
    vi.useFakeTimers();
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<App />);
    mocks.controllers[0].saveImage.mockImplementation(saveImage);

    fireEvent.click(button());
    expect(button().textContent).toBe('Saving…');
    expect(button().disabled).toBe(true);

    await act(async () => {});
    expect(button().textContent).toBe(label);
    act(() => void vi.advanceTimersByTime(1599));
    expect(button().disabled).toBe(true);
    act(() => void vi.advanceTimersByTime(1));
    expect(button().textContent).toBe('Save Image');
    expect(button().disabled).toBe(false);
  });
});

describe('chụp bằng chữ V', () => {
  const countdown = () => byId('countdown')?.textContent;
  const startCountdown = () => act(() => live(mocks.gestures)[0].deps.capture.startCountdown());

  it('hiện 3-2-1 rồi lưu, nút Save hiện cùng trạng thái', async () => {
    vi.useFakeTimers();
    render(<App />);
    startCountdown();
    expect(countdown()).toContain('3');
    expect((byId('save-btn') as HTMLButtonElement).disabled).toBe(true);
    await act(async () => void (await vi.advanceTimersByTimeAsync(2000)));
    expect(countdown()).toContain('1');
    expect(mocks.controllers[0].saveImage).not.toHaveBeenCalled();
    await act(async () => void (await vi.advanceTimersByTimeAsync(1000)));
    expect(mocks.controllers[0].saveImage).toHaveBeenCalledTimes(1);
    expect(countdown()).toBe('');
    expect(byId('save-btn')?.textContent).toBe('Saved');
  });

  it('Escape hủy đếm ngược trước, chưa đóng hướng dẫn', async () => {
    vi.useFakeTimers();
    render(<App />);
    startCountdown();
    press('Escape');
    expect(countdown()).toBe('');
    expect(byId('onboarding')?.hidden).toBe(false);
    press('Escape');
    expect(byId('onboarding')?.hidden).toBe(true);
    await act(async () => void (await vi.advanceTimersByTimeAsync(5000)));
    expect(mocks.controllers[0].saveImage).not.toHaveBeenCalled();
  });

  it('unmount khi đang đếm thì không lưu', async () => {
    vi.useFakeTimers();
    const { unmount } = render(<App />);
    startCountdown();
    unmount();
    await vi.advanceTimersByTimeAsync(5000);
    expect(mocks.controllers[0].saveImage).not.toHaveBeenCalled();
  });

  it('tự lưu bị chặn thì gợi ý bấm nút', async () => {
    vi.useFakeTimers();
    render(<App />);
    mocks.controllers[0].saveImage.mockResolvedValue(false);
    startCountdown();
    await act(async () => void (await vi.advanceTimersByTimeAsync(3000)));
    expect(countdown()).toContain('Press Save Image');
  });
});

describe('Onboarding', () => {
  const isOpen = () => !byId('onboarding')?.hidden;

  it('tự mở lần đầu, nút bắt đầu đóng lại và ghi nhớ', () => {
    render(<App />);
    expect(isOpen()).toBe(true);
    fireEvent.click(screen.getByText('Start'));
    expect(isOpen()).toBe(false);
    expect(localStorage.getItem(SEEN_KEY)).toBe('1');
  });

  it('Escape cũng đóng và ghi nhớ', () => {
    render(<App />);
    press('Escape');
    expect(isOpen()).toBe(false);
    expect(localStorage.getItem(SEEN_KEY)).toBe('1');
  });

  it('đã xem thì không tự mở, nút Controls mở lại được', () => {
    localStorage.setItem(SEEN_KEY, '1');
    render(<App />);
    expect(isOpen()).toBe(false);
    fireEvent.click(screen.getByText('Controls'));
    expect(isOpen()).toBe(true);
  });

  it('localStorage ném lỗi thì vẫn mở và đóng được', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError');
    });
    render(<App />);
    expect(isOpen()).toBe(true);
    fireEvent.click(screen.getByText('Start'));
    expect(isOpen()).toBe(false);
  });
});

describe('quyền camera', () => {
  const service = () => live(mocks.gestures)[0];

  it.each([
    ['Start', () => fireEvent.click(screen.getByText('Start'))],
    ['Escape', () => press('Escape')],
  ])('lần đầu chỉ tải mô hình, đóng hướng dẫn bằng %s mới mở camera', (_name, dismiss) => {
    render(<App />);
    expect(service().loadModel).toHaveBeenCalledTimes(1);
    expect(service().startCamera).not.toHaveBeenCalled();
    dismiss();
    expect(service().startCamera).toHaveBeenCalledTimes(1);
    expect(mocks.controllers).toHaveLength(1);
  });

  it('người dùng cũ: mở camera ngay, mở lại hướng dẫn không ảnh hưởng', () => {
    localStorage.setItem(SEEN_KEY, '1');
    render(<App />);
    expect(service().startCamera).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText('Controls'));
    fireEvent.click(screen.getByText('Start'));
    expect(service().startCamera).toHaveBeenCalledTimes(1);
  });
});

describe('xem ảnh bằng bàn phím', () => {
  it('P mở và đóng ảnh, mũi tên chuyển ảnh', () => {
    render(<App />);
    press('ArrowRight');
    expect(appState().mode).toBe('TREE');
    press('p');
    expect(appState()).toMatchObject({ mode: 'FOCUS', focusTarget: 'random' });
    press('ArrowRight');
    expect(appState().focusTarget).toBe('next');
    press('ArrowLeft');
    expect(appState()).toMatchObject({ mode: 'FOCUS', focusTarget: 'previous' });
    press('P');
    expect(appState()).toMatchObject({ mode: 'TREE', focusTarget: null });
  });

  it('chưa có ảnh thì bỏ qua P', () => {
    render(<App />);
    mocks.controllers[0].pickRandomPhoto.mockReturnValue(null);
    press('s');
    press('p');
    expect(appState()).toMatchObject({ mode: 'SCATTER', focusTarget: null });
  });
});

describe('phím tắt', () => {
  it('T, S đổi Mode; H, D bật tắt class trên body', () => {
    render(<App />);
    appState().focusTarget = {};
    press('s');
    expect(appState()).toMatchObject({ mode: 'SCATTER', focusTarget: null });
    press('T');
    expect(appState().mode).toBe('TREE');

    press('d');
    press('h');
    expect([...document.body.classList].sort()).toEqual(['debug-visible', 'ui-hidden-all']);
    press('d');
    press('h');
    expect(document.body.classList).toHaveLength(0);
  });

  it('bỏ qua tổ hợp phím và phím gõ trong input', () => {
    render(<App />);
    press('s', document.body, { ctrlKey: true });
    press('s', byId('file-input')!);
    expect(appState().mode).toBe('TREE');
  });
});

describe('chọn ảnh', () => {
  it.each(['file-input', 'folder-input'])('%s chuyển tệp cho scene và xóa giá trị input', (id) => {
    render(<App />);
    const input = byId(id) as HTMLInputElement;
    const file = new File(['x'], 'a.png', { type: 'image/png' });
    const reset = vi.fn();
    Object.defineProperty(input, 'files', { value: [file] });
    Object.defineProperty(input, 'value', { get: () => 'a.png', set: reset });
    fireEvent.change(input);
    expect(mocks.controllers[0].photos.addFiles).toHaveBeenCalledWith([file]);
    expect(reset).toHaveBeenCalledWith('');
  });

  it('input thư mục có webkitdirectory', () => {
    render(<App />);
    expect(byId('folder-input')?.hasAttribute('webkitdirectory')).toBe(true);
  });
});

describe('khung webcam', () => {
  it('hiện trạng thái và số liệu, ẩn khi không dùng được cử chỉ', () => {
    render(<App />);
    act(() => ui().patch({ status: 'Open palm · Nebula', debug: 'size 0.2' }));
    expect(byId('status-info')?.textContent).toBe('Open palm · Nebula');
    expect(byId('debug-info')?.textContent).toBe('size 0.2');

    act(() => ui().patch({ webcamVisible: false }));
    expect(byId('webcam-wrapper')?.className).toBe('message-only');
    expect(byId('status-info')?.textContent).toBe('Open palm · Nebula');
    expect(byId('webcam')).not.toBeNull();
  });

  it('nút và phím C ẩn khung, video vẫn còn để nhận diện tay', () => {
    render(<App />);
    fireEvent.click(byId('camera-btn')!);
    expect(document.body.className).toBe('camera-hidden');
    expect(byId('camera-btn')?.textContent).toBe('Show Camera');
    expect((byId('camera-size') as HTMLInputElement).disabled).toBe(true);
    expect(byId('webcam')).not.toBeNull();
    expect(live(mocks.gestures)).toHaveLength(1);
    press('c');
    expect(document.body.className).toBe('');
  });

  it('nhớ kích cỡ và trạng thái ẩn cho lần mở sau', () => {
    const size = () => document.body.style.getPropertyValue('--camera-size');
    const { unmount } = render(<App />);
    expect(size()).toBe('360px');
    fireEvent.change(byId('camera-size')!, { target: { value: '500' } });
    expect(size()).toBe('500px');
    press('c');
    unmount();
    expect(size()).toBe('');

    render(<App />);
    expect(size()).toBe('500px');
    expect(document.body.className).toBe('camera-hidden');
  });
});

describe('tham số URL', () => {
  it('demo=1: ẩn UI, không onboarding, không cử chỉ, bỏ qua phím tắt', () => {
    setUrl('?demo=1');
    render(<App />);
    expect(mocks.controllers[0].deps.demo).toEqual({ active: true });
    expect(mocks.gestures).toHaveLength(0);
    expect(byId('onboarding')?.hidden).toBe(true);
    expect(document.body.className).toBe('ui-hidden-all');
    press('h');
    press('s');
    expect(document.body.className).toBe('ui-hidden-all');
    expect(appState().mode).toBe('TREE');
  });

  it('debug=1 hiện số liệu, delegate được chuyển cho nhận diện tay', () => {
    setUrl('?debug=1&delegate=cpu');
    render(<App />);
    expect(document.body.className).toBe('debug-visible');
    expect(live(mocks.gestures)[0].deps.delegate).toBe('CPU');
  });

  it('year đổi chữ trên trang và được chuyển cho scene và cử chỉ', () => {
    setUrl('?year=2027');
    render(<App />);
    expect(document.querySelector('h1')?.textContent).toBe('Happy New Year');
    expect(screen.getByText('Gathers the particles into 2027')).toBeTruthy();
    expect(mocks.controllers[0].deps.occasion).toEqual({ kind: 'newYear', year: 2027 });
    expect(live(mocks.gestures)[0].deps.modeLabel.SCATTER).toBe('Open palm · Fireworks');
  });

  it('year không hợp lệ thì vẫn là Giáng sinh', () => {
    setUrl('?year=abc');
    render(<App />);
    expect(screen.getByText('Merry Christmas')).toBeTruthy();
    expect(mocks.controllers[0].deps.occasion).toEqual({ kind: 'christmas' });
    expect(byId('year-countdown')).toBeNull();
  });

  it('lunar dùng tên Lunar New Year và đếm ngược tới ngày đầu năm âm lịch', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2027, 1, 5));
    setUrl('?lunar=2027');
    render(<App />);
    expect(document.querySelector('h1')?.textContent).toBe('Happy Lunar New Year');
    expect(byId('year-countdown')?.textContent).toBe('Lunar New Year in 1d 00:00:00');
    expect(byId('create-card-link')?.getAttribute('href')).toBe('/create/?lunar=2027');
  });

  it('age: vẫy tay và nút đều thổi nến, thổi xong thì cho thắp lại', () => {
    setUrl('?age=25');
    render(<App />);
    const [controller] = mocks.controllers;
    const button = byId('candles-btn')!;
    expect(live(mocks.gestures)[0].deps.onWave(-1)).toBe(true);
    expect(controller.blowCandles).toHaveBeenLastCalledWith(-1);

    expect(button.textContent).toBe('Blow Out');
    fireEvent.click(button);
    expect(controller.blowCandles).toHaveBeenLastCalledWith(1);

    act(() => controller.deps.onCandles(false));
    expect(button.textContent).toBe('Light Again');
    fireEvent.click(button);
    expect(controller.lightCandles).toHaveBeenCalledTimes(1);
  });

  it('bấm thổi khi đang xem ảnh thì gom bánh lại trước', () => {
    setUrl('?age=25');
    render(<App />);
    mocks.controllers[0].blowCandles.mockReturnValue(false);
    press('p');
    expect(appState().mode).toBe('FOCUS');
    fireEvent.click(byId('candles-btn')!);
    expect(appState()).toMatchObject({ mode: 'TREE', focusTarget: null });
  });

  describe('đếm ngược năm mới', () => {
    const openAt = (secondsBefore: number) => {
      vi.useFakeTimers();
      vi.setSystemTime(new Date(2027, 0, 1).getTime() - secondsBefore * 1000);
      setUrl('?year=2027');
      render(<App />);
    };
    // One second at a time, so React can schedule the next tick
    const pass = (seconds: number) => {
      for (let i = 0; i < seconds; i++) act(() => void vi.advanceTimersByTime(1000));
    };

    it('10 giây cuối hiện số lớn, đúng giao thừa thì bắn pháo hoa một lần', () => {
      openAt(12);
      expect(byId('year-countdown')?.textContent).toBe('2027 in 00:00:12');
      pass(2);
      expect(byId('year-countdown')).toBeNull();
      expect(byId('final-countdown')?.textContent).toBe('10');
      pass(9);
      expect(byId('final-countdown')?.textContent).toBe('1');
      expect(mocks.controllers[0].celebrate).not.toHaveBeenCalled();
      pass(5);
      expect(byId('final-countdown')).toBeNull();
      expect(mocks.controllers[0].celebrate).toHaveBeenCalledTimes(1);
    });

    it('mở trang sau giao thừa thì không đếm, không tự bắn', () => {
      openAt(-60);
      pass(3);
      expect(byId('year-countdown')).toBeNull();
      expect(mocks.controllers[0].celebrate).not.toHaveBeenCalled();
    });
  });

  it('link lời chúc hiện lời chúc trước, hướng dẫn chỉ mở khi bấm nút', () => {
    setUrl('?to=Lan&msg=Ch%C3%BAc%20m%E1%BB%ABng%20%3Cb%3En%C4%83m%20m%E1%BB%9Bi%3C%2Fb%3E');
    render(<App />);
    expect(screen.getByText('Lan')).toBeTruthy();
    // Shown as text, never as HTML
    expect(screen.getByText('Chúc mừng <b>năm mới</b>')).toBeTruthy();
    expect(byId('onboarding')?.hidden).toBe(true);
    expect(byId('webcam-wrapper')?.className).toBe('message-only');
    expect(live(mocks.gestures)[0].startCamera).not.toHaveBeenCalled();

    fireEvent.click(byId('greeting-guide-btn')!);
    expect(byId('onboarding')?.hidden).toBe(false);
    fireEvent.click(byId('onboarding-close')!);
    expect(live(mocks.gestures)[0].startCamera).toHaveBeenCalledTimes(1);
    expect(byId('greeting-guide-btn')).toBeNull();
  });

  it('không có to và msg thì không có lời chúc', () => {
    setUrl('?to=%20&msg=');
    render(<App />);
    expect(byId('greeting')).toBeNull();
    expect(byId('onboarding')?.hidden).toBe(false);
  });

  it('chỉ demo=1 mới bật demo; quality được chuyển cho scene', () => {
    setUrl('?demo=true&quality=low');
    render(<App />);
    expect(mocks.controllers[0].deps).toMatchObject({ demo: { active: false }, forcedQuality: 'low' });
  });
});
