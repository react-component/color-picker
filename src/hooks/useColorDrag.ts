import { useEffect, useRef, useState } from 'react';
import type { Color } from '../color';
import type { TransformOffset } from '../interface';

type EventType =
  | MouseEvent
  | React.MouseEvent<Element, MouseEvent>
  | React.TouchEvent<Element>
  | TouchEvent;

type EventHandle = (e: EventType) => void;

interface useColorDragProps {
  color: Color;
  containerRef: React.RefObject<HTMLDivElement>;
  targetRef: React.RefObject<HTMLDivElement>;
  direction?: 'x' | 'y';
  onDragChange?: (offset: TransformOffset) => void;
  onDragChangeComplete?: () => void;
  onDragCancel?: () => void;
  calculate?: () => TransformOffset;
  /** Disabled drag */
  disabledDrag?: boolean;
}

type Point = Pick<MouseEvent, 'pageX' | 'pageY'>;

function getPosition(obj: Point, doc: Document) {
  const scrollXOffset =
    doc.documentElement.scrollLeft ||
    doc.body.scrollLeft ||
    doc.defaultView?.pageXOffset ||
    0;
  const scrollYOffset =
    doc.documentElement.scrollTop ||
    doc.body.scrollTop ||
    doc.defaultView?.pageYOffset ||
    0;
  return { pageX: obj.pageX - scrollXOffset, pageY: obj.pageY - scrollYOffset };
}

function useColorDrag(
  props: useColorDragProps,
): [TransformOffset, EventHandle] {
  const {
    targetRef,
    containerRef,
    direction,
    onDragChange,
    onDragChangeComplete,
    onDragCancel,
    calculate,
    color,
    disabledDrag,
  } = props;
  const [offsetValue, setOffsetValue] = useState({ x: 0, y: 0 });
  const cleanupRef = useRef<() => void>(null);
  const touchIdRef = useRef<number | undefined>(undefined);

  // Always get position from `color`
  useEffect(() => {
    setOffsetValue(calculate());
  }, [color]);

  const removeListeners = () => {
    cleanupRef.current?.();
    cleanupRef.current = null;
  };

  useEffect(() => removeListeners, []);

  useEffect(() => {
    if (disabledDrag) {
      removeListeners();
      onDragCancel?.();
    }
  }, [disabledDrag, onDragCancel]);

  const updateOffset = (point: Point) => {
    const { pageX, pageY } = getPosition(
      point,
      containerRef.current.ownerDocument,
    );
    const {
      x: rectX,
      y: rectY,
      width,
      height,
    } = containerRef.current.getBoundingClientRect();
    const { width: targetWidth, height: targetHeight } =
      targetRef.current.getBoundingClientRect();

    const centerOffsetX = targetWidth / 2;
    const centerOffsetY = targetHeight / 2;

    const offsetX = Math.max(0, Math.min(pageX - rectX, width)) - centerOffsetX;
    const offsetY =
      Math.max(0, Math.min(pageY - rectY, height)) - centerOffsetY;

    const calcOffset = {
      x: offsetX,
      y: direction === 'x' ? offsetValue.y : offsetY,
    };

    // Exclusion of boundary cases
    if (
      (targetWidth === 0 && targetHeight === 0) ||
      targetWidth !== targetHeight
    ) {
      return false;
    }

    onDragChange?.(calcOffset);
  };

  function getDragPoint(e: EventType) {
    if (!('touches' in e)) {
      return e;
    }
    const list = e.changedTouches?.length ? e.changedTouches : e.touches;
    for (let i = 0; i < list.length; i += 1) {
      if (list[i].identifier === touchIdRef.current) {
        return list[i];
      }
    }
    return undefined;
  }

  const onDragMove: EventHandle = e => {
    const point = getDragPoint(e);
    if (point) {
      e.preventDefault();
      updateOffset(point);
    }
  };

  const onDragStop: EventHandle = e => {
    if ('touches' in e && e.changedTouches?.length && !getDragPoint(e)) {
      return;
    }
    const canceled = e.type === 'touchcancel';
    if (!canceled) {
      e.preventDefault();
    }
    removeListeners();
    if (!canceled) {
      onDragChangeComplete?.();
    } else {
      onDragCancel?.();
    }
  };

  const onDragStart: EventHandle = e => {
    // https://github.com/ant-design/ant-design/issues/43529
    removeListeners();

    if (disabledDrag) {
      return;
    }
    // The new drag replaces any previous one, even if its finger is still down.
    const start = 'touches' in e ? (e.changedTouches?.[0] ?? e.touches[0]) : e;
    if (!start) {
      return;
    }
    touchIdRef.current = 'identifier' in start ? start.identifier : undefined;
    const doc = containerRef.current.ownerDocument;
    doc.addEventListener('mousemove', onDragMove);
    doc.addEventListener('mouseup', onDragStop);
    // Browsers treat document-level touch listeners as passive by default,
    // which makes preventDefault() a no-op and lets the page scroll during a
    // drag. The listener only exists while a drag is in progress, so opting
    // out of passive costs nothing for normal scrolling.
    doc.addEventListener('touchmove', onDragMove, { passive: false });
    doc.addEventListener('touchend', onDragStop);
    doc.addEventListener('touchcancel', onDragStop);
    // Keep the document and handlers that started this drag, even after unmount.
    cleanupRef.current = () => {
      doc.removeEventListener('mousemove', onDragMove);
      doc.removeEventListener('mouseup', onDragStop);
      doc.removeEventListener('touchmove', onDragMove);
      doc.removeEventListener('touchend', onDragStop);
      doc.removeEventListener('touchcancel', onDragStop);
    };
    try {
      updateOffset(start);
    } catch (error) {
      removeListeners();
      onDragCancel?.();
      throw error;
    }
  };

  return [offsetValue, onDragStart];
}

export default useColorDrag;
