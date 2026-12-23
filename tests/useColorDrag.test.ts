import { fireEvent, renderHook } from '@testing-library/react';
import useColorDrag from '../src/hooks/useColorDrag';
import { defaultColor } from '../src/util';

it('cleans up the drag if the initial change throws', () => {
  const node = document.createElement('div');
  vi.spyOn(node, 'getBoundingClientRect').mockReturnValue(
    new DOMRect(0, 0, 100, 100),
  );
  const error = new Error('initial change failed');
  const onDragChange = vi.fn().mockImplementationOnce(() => {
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
  expect(start).toThrow(error);
  const move = new MouseEvent('mousemove', { cancelable: true });
  fireEvent(document, move);
  fireEvent.mouseUp(document);
  expect(move.defaultPrevented).toBe(false);
  expect(onDragChange).toHaveBeenCalledTimes(1);
  expect(onDragChangeComplete).not.toHaveBeenCalled();
  expect(onDragCancel).toHaveBeenCalledTimes(1);

  start();
  fireEvent.mouseUp(document);
  expect(onDragChangeComplete).toHaveBeenCalledTimes(1);
});
