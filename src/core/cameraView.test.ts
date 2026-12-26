import { expect, it } from 'vitest';
import { CAMERA_SIZE, parseCameraView, serializeCameraView } from './cameraView';

const defaults = { cameraHidden: false, cameraSize: CAMERA_SIZE.default };

it('đọc lại đúng những gì đã lưu', () => {
  const view = { cameraHidden: true, cameraSize: 500 };
  expect(parseCameraView(serializeCameraView(view))).toEqual(view);
});

it.each([null, '', 'null', '{', '5', '{"hidden":"yes","size":"big"}'])('dữ liệu %j → mặc định', (json) => {
  expect(parseCameraView(json)).toEqual(defaults);
});

it('kích cỡ ngoài khoảng thì được đưa về giới hạn', () => {
  expect(parseCameraView('{"size":9999}').cameraSize).toBe(CAMERA_SIZE.max);
  expect(parseCameraView('{"size":1}').cameraSize).toBe(CAMERA_SIZE.min);
});
