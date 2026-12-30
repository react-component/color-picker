import { fireEvent, renderHook } from '@testing-library/react';
import useColorDrag from '../src/hooks/useColorDrag';
import { defaultColor } from '../src/util';

it.each(['initial', 'move', 'touchmove'])('cancels failed %s', phase => {
  const node = document.createElement('div');
  vi.spyOn(node, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 100, 100),
  );
  const error = new Error('change failed');
  const onDragChange = vi.fn();
  if (phase !== 'initial') onDragChange.mockImplementationOnce(() => {});
  onDragChange.mockImplementationOnce(() => {
    throw error;
  });
  const onDragCancel = vi.fn();
  const onDragChangeComplete = vi.fn();
  const { result } = renderHook(() =>
    useColorDrag({
      color: defaultColor,
      containerRef: { current: node },
      targetRef: { current: node },
      calculate: () => ({ x: 0, y: 0 }),
      onDragChange,
      onDragCancel,
      onDragChangeComplete,
    }),
  );

  const touch = phase === 'touchmove';
  const point = { identifier: 7, pageX: 20, pageY: 30 } as Touch;
  const moveType = touch ? 'touchmove' : 'mousemove';
  const moveEvent = () =>
    touch
      ? new TouchEvent('touchmove', {
          changedTouches: [point],
          cancelable: true,
        })
      : new MouseEvent('mousemove', { cancelable: true });
  const start = () =>
    result.current[1](
      touch
        ? new TouchEvent('touchstart', { changedTouches: [point] })
        : new MouseEvent('mousedown'),
    );
  const end = () =>
    touch
      ? fireEvent.touchEnd(document, { changedTouches: [point] })
      : fireEvent.mouseUp(document);

  if (phase === 'initial') {
    expect(start).toThrow(error);
  } else {
    const listen = vi.spyOn(document, 'addEventListener');
    try {
      start();
      const [, onMove] = listen.mock.calls.find(([type]) => type === moveType)!;
      expect(() => (onMove as EventListener)(moveEvent())).toThrow(error);
    } finally {
      listen.mockRestore();
    }
  }
  const move = moveEvent();
  fireEvent(document, move);
  end();
  expect(move.defaultPrevented).toBe(false);
  expect(onDragChange).toHaveBeenCalledTimes(phase === 'initial' ? 1 : 2);
  expect(onDragChangeComplete).not.toHaveBeenCalled();
  expect(onDragCancel).toHaveBeenCalledTimes(1);

  start();
  end();
  expect(onDragChangeComplete).toHaveBeenCalledTimes(1);
});
