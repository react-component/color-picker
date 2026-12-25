import { fireEvent, renderHook } from '@testing-library/react';
import useColorDrag from '../src/hooks/useColorDrag';
import { defaultColor } from '../src/util';

it.each(['initial', 'move'])('cancels a failed %s update', phase => {
  const node = document.createElement('div');
  vi.spyOn(node, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 100, 100),
  );
  const error = new Error('change failed');
  const onDragChange = vi.fn();
  if (phase === 'move') onDragChange.mockImplementationOnce(() => {});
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

  const start = () => result.current[1](new MouseEvent('mousedown'));
  if (phase === 'initial') {
    expect(start).toThrow(error);
  } else {
    const listen = vi.spyOn(document, 'addEventListener');
    try {
      start();
      const [, onMove] = listen.mock.calls.find(
        ([type]) => type === 'mousemove',
      )!;
      expect(() =>
        (onMove as EventListener)(new MouseEvent('mousemove')),
      ).toThrow(error);
    } finally {
      listen.mockRestore();
    }
  }
  const move = new MouseEvent('mousemove', { cancelable: true });
  fireEvent(document, move);
  fireEvent.mouseUp(document);
  expect(move.defaultPrevented).toBe(false);
  expect(onDragChange).toHaveBeenCalledTimes(phase === 'move' ? 2 : 1);
  expect(onDragChangeComplete).not.toHaveBeenCalled();
  expect(onDragCancel).toHaveBeenCalledTimes(1);

  start();
  fireEvent.mouseUp(document);
  expect(onDragChangeComplete).toHaveBeenCalledTimes(1);
});
