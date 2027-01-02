/* eslint-disable @typescript-eslint/no-loop-func */
import { spyElementPrototypes, useMobile } from '@rc-component/util';
import {
  act,
  createEvent,
  fireEvent,
  render,
  screen,
} from '@testing-library/react';
import React, { useState } from 'react';
import { expect } from 'vitest';
import type { BaseSliderProps } from '../src';
import ColorPicker, { Color } from '../src';
import DefaultSlider from '../src/components/Slider';
import { defaultColor } from '../src/util';

vi.mock('@rc-component/trigger', async () => {
  return await import('@rc-component/trigger/lib/mock');
});

// Mock the hook because isMobile caches its result.
vi.mock('@rc-component/util', async importOriginal => {
  const util = await importOriginal<typeof import('@rc-component/util')>();
  return {
    ...util,
    useMobile: vi.fn(() => false),
  };
});

export async function waitFakeTimer(advanceTime = 1000, times = 20) {
  for (let i = 0; i < times; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    await act(async () => {
      await Promise.resolve();

      if (advanceTime > 0) {
        vi.advanceTimersByTime(advanceTime);
      } else {
        vi.runAllTimers();
      }
    });
  }
}

function doMouseMove(
  container,
  start,
  end,
  element = 'rc-color-picker-handler',
) {
  const mouseDown = createEvent.mouseDown(
    container.getElementsByClassName(element)[0],
    {
      pageX: start,
      pageY: start,
    },
  );
  fireEvent(container.getElementsByClassName(element)[0], mouseDown);

  // Drag
  const mouseMove: any = new Event('mousemove');
  mouseMove.pageX = end;
  mouseMove.pageY = end;

  fireEvent(document, mouseMove);

  const mouseUp = createEvent.mouseUp(document);
  fireEvent(document, mouseUp);
}

function doTouchMove(
  container: HTMLElement,
  start: number,
  end: number,
  element = 'rc-color-picker-handler',
) {
  const touchStart: any = createEvent.touchStart(
    container.getElementsByClassName(element)[0],
    {
      touches: [{}],
    },
  );
  touchStart.touches[0].pageX = start;
  touchStart.touches[0].pageY = 233;
  fireEvent(container.getElementsByClassName(element)[0], touchStart);

  // Drag
  const touchMove: any = createEvent.touchMove(document, {
    touches: [{}],
  });
  touchMove.touches[0].pageX = end;
  touchMove.touches[0].pageY = 233;
  fireEvent(document, touchMove);
}

describe('ColorPicker', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  function renderDragTrack(name: string, width: number, height: number) {
    const onChange = vi.fn();
    const onChangeComplete = vi.fn();
    const { container } = render(
      <ColorPicker
        defaultValue="#ff0000"
        onChange={onChange}
        onChangeComplete={onChangeComplete}
      />,
    );
    const track = container.querySelector(`.rc-color-picker-${name}`);
    const handle = track.querySelector(
      '.rc-color-picker-handler',
    ).parentElement;
    vi.spyOn(track, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(10, 20, 200, 100),
    );
    vi.spyOn(handle, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, width, height),
    );
    return { track, onChange, onChangeComplete };
  }

  it.each([
    ['select', { s: 0.25, b: 0.75 }],
    ['slider-hue', { h: 90 }],
    ['slider-alpha', { a: 0.25 }],
  ] as const)(
    'drags %s with a non-uniformly scaled handle',
    (name, expected) => {
      const { track, onChange, onChangeComplete } = renderDragTrack(
        name,
        12,
        20,
      );
      fireEvent.mouseDown(track, { clientX: 110, clientY: 70 });
      fireEvent.mouseMove(document, { clientX: 60, clientY: 45 });
      fireEvent.mouseUp(document);
      expect(onChange).toHaveBeenCalledTimes(2);
      expect(onChangeComplete).toHaveBeenCalledTimes(1);
      expect(onChangeComplete.mock.calls[0][0].toHsb()).toMatchObject(expected);
    },
  );

  it.each([
    [0, 12],
    [12, 0],
  ])('ignores a %d by %d handle', (width, height) => {
    const { track, onChange } = renderDragTrack('select', width, height);
    fireEvent.mouseDown(track, { clientX: 60, clientY: 45 });
    fireEvent.mouseUp(document);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('Should component render correct', () => {
    const { container } = render(<ColorPicker defaultValue={defaultColor} />);
    expect(container).toMatchSnapshot();
    expect(container.querySelector('.rc-color-picker-panel')).toBeTruthy();
  });

  it.each([
    [0, 'rgb(0, 0, 0)'],
    [0x123456, 'rgb(18, 52, 86)'],
  ] as const)('renders packed RGB color %i', (value, background) => {
    const { container, rerender } = render(
      <ColorPicker defaultValue={value} />,
    );
    const swatch = container.querySelector(
      '.rc-color-picker-color-block-inner',
    );

    expect(swatch).toHaveStyle({ background });
    rerender(<ColorPicker value={value} />);
    expect(swatch).toHaveStyle({ background });
    expect(new Color(value).toRgbString()).toBe(background.replace(/ /g, ''));
  });

  it.each(['', NaN])('keeps the default fallback for %s', defaultValue => {
    const { container } = render(<ColorPicker defaultValue={defaultValue} />);
    const swatch = container.querySelector(
      '.rc-color-picker-color-block-inner',
    );

    expect(swatch).toHaveStyle({ background: 'rgb(22, 119, 255)' });
  });

  it('Should component onChange work on no control mode', () => {
    const spyDom = spyElementPrototypes(HTMLElement, {
      getBoundingClientRect: () => ({
        x: 0,
        y: 100,
        width: 100,
        height: 100,
      }),
    });
    const handleChange = vi.fn();
    const { container } = render(<ColorPicker onChange={handleChange} />);
    expect(container).toMatchSnapshot();
    expect(container.querySelector('.rc-color-picker-panel')).toBeTruthy();
    doMouseMove(container, 0, 999);
    expect(handleChange).toBeCalled();

    spyDom.mockRestore();
  });

  it('Should not move position when control locked', () => {
    const spyDom = spyElementPrototypes(HTMLElement, {
      getBoundingClientRect: () => ({
        x: 0,
        y: 100,
        width: 100,
        height: 100,
      }),
    });
    const handleChange = vi.fn();
    const { container } = render(
      <ColorPicker value="#939393" onChange={handleChange} />,
    );

    const offsetHandleEle = container.querySelector('.rc-color-picker-palette')
      .firstChild as HTMLDivElement;
    const { left, top } = offsetHandleEle.style;

    doMouseMove(container, 0, 999);
    expect(handleChange).toHaveBeenCalled();
    expect(offsetHandleEle.style.left).toBe(left);
    expect(offsetHandleEle.style.top).toBe(top);

    spyDom.mockRestore();
  });

  it('Should pick color work by mouse', () => {
    const spyDom = spyElementPrototypes(HTMLElement, {
      getBoundingClientRect: () => ({
        x: 0,
        y: 100,
        width: 100,
        height: 100,
      }),
    });
    const App = () => {
      const [value, setValue] = useState(defaultColor);
      return (
        <>
          <ColorPicker value={value} onChange={setValue} />
          <div className="pick-color">{value.toHsbString()}</div>
          <div>{value.toHexString()}</div>
        </>
      );
    };
    const { container } = render(<App />);
    expect(container.querySelector('.pick-color').innerHTML).toBe(
      'hsb(215, 91%, 100%)',
    );

    doMouseMove(container, 0, 999);
    expect(container.querySelector('.pick-color').innerHTML).toBe(
      'hsb(215, 100%, 0%)',
    );

    doMouseMove(
      container.querySelector('.rc-color-picker-slider-hue'),
      0,
      9999,
    );
    expect(container.querySelector('.pick-color').innerHTML).toBe(
      'hsb(0, 100%, 0%)',
    );

    doMouseMove(
      container.querySelector('.rc-color-picker-slider-alpha'),
      9999,
      0,
    );
    expect(container.querySelector('.pick-color').innerHTML).toBe(
      'hsba(0, 100%, 0%, 0)',
    );

    spyDom.mockRestore();
  });

  it('Should no control pick color work', () => {
    const spyDom = spyElementPrototypes(HTMLElement, {
      getBoundingClientRect: () => ({
        x: 0,
        y: 100,
        width: 100,
        height: 100,
      }),
    });
    const App = () => {
      const [value, setValue] = useState(defaultColor);
      return (
        <>
          <ColorPicker value={value} onChange={setValue} />
          <div className="pick-color">{value.toHsbString()}</div>
          <div>{value.toHexString()}</div>
        </>
      );
    };
    const { container } = render(<App />);
    expect(container.querySelector('.pick-color').innerHTML).toBe(
      'hsb(215, 91%, 100%)',
    );

    doMouseMove(container, 0, 9999);
    expect(container.querySelector('.pick-color').innerHTML).toBe(
      'hsb(215, 100%, 0%)',
    );

    doMouseMove(
      container.querySelector('.rc-color-picker-slider-hue'),
      0,
      9999,
    );
    expect(container.querySelector('.pick-color').innerHTML).toBe(
      'hsb(0, 100%, 0%)',
    );

    doMouseMove(
      container.querySelector('.rc-color-picker-slider-alpha'),
      9999,
      0,
    );
    expect(container.querySelector('.pick-color').innerHTML).toBe(
      'hsba(0, 100%, 0%, 0)',
    );

    spyDom.mockRestore();
  });

  it('Should pick color work by touch', () => {
    const spyDom = spyElementPrototypes(HTMLElement, {
      getBoundingClientRect: () => ({
        x: 0,
        y: 100,
        width: 100,
        height: 100,
      }),
    });
    const App = () => {
      const [value, setValue] = useState(defaultColor);
      return (
        <>
          <div className="pick-color">{value.toHsbString()}</div>
          <ColorPicker value={value} onChange={setValue} />
        </>
      );
    };
    const { container } = render(<App />);
    expect(container.querySelector('.pick-color').innerHTML).toBe(
      'hsb(215, 91%, 100%)',
    );

    doTouchMove(container, 0, 9999);
    expect(container.querySelector('.pick-color').innerHTML).toBe(
      'hsb(215, 100%, 0%)',
    );

    doTouchMove(
      container.querySelector('.rc-color-picker-slider-hue'),
      0,
      9999,
    );
    expect(container.querySelector('.pick-color').innerHTML).toBe(
      'hsb(0, 100%, 0%)',
    );

    doTouchMove(
      container.querySelector('.rc-color-picker-slider-alpha'),
      9999,
      0,
    );
    expect(container.querySelector('.pick-color').innerHTML).toBe(
      'hsba(0, 100%, 0%, 0)',
    );

    spyDom.mockRestore();
  });

  it.each(['mouse', 'touch'])('tracks %s drags inside an iframe', kind => {
    const frame = document.body.appendChild(document.createElement('iframe'));
    const doc = frame.contentDocument;
    const container = doc.body.appendChild(doc.createElement('div'));
    const spyDom = spyElementPrototypes(doc.defaultView.HTMLElement, {
      getBoundingClientRect: () => ({ x: 0, y: 100, width: 100, height: 100 }),
    });
    const onChange = vi.fn();
    const onChangeComplete = vi.fn();
    const { unmount } = render(
      <ColorPicker onChange={onChange} onChangeComplete={onChangeComplete} />,
      { container },
    );

    try {
      const handle = container.querySelector('.rc-color-picker-handler');
      if (kind === 'mouse') {
        fireEvent.mouseDown(handle, { clientX: 10, clientY: 110 });
      } else {
        fireEvent.touchStart(handle, { touches: [{ pageX: 10, pageY: 110 }] });
      }
      onChange.mockClear();
      fireEvent.mouseMove(document.body, { clientX: 30, clientY: 120 });
      expect(onChange).not.toHaveBeenCalled();

      if (kind === 'mouse') {
        fireEvent.mouseMove(doc.body, { clientX: 75, clientY: 120 });
        fireEvent.mouseUp(doc.body);
      } else {
        doc.documentElement.scrollLeft = 30;
        fireEvent.touchMove(doc.body, {
          touches: [{ pageX: 105, pageY: 120 }],
        });
        fireEvent.touchEnd(doc.body);
      }
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChange.mock.calls[0][0].toHsb().s).toBeCloseTo(0.75);
      expect(onChangeComplete).toHaveBeenCalledTimes(1);
    } finally {
      unmount();
      spyDom.mockRestore();
      frame.remove();
    }
  });

  it('Should stop dragging on touch cancel without completing the change', () => {
    const spyDom = spyElementPrototypes(HTMLElement, {
      getBoundingClientRect: () => ({
        x: 0,
        y: 100,
        width: 100,
        height: 100,
      }),
    });
    const onChange = vi.fn();
    const onChangeComplete = vi.fn();

    try {
      const { container } = render(
        <ColorPicker
          defaultValue={defaultColor}
          onChange={onChange}
          onChangeComplete={onChangeComplete}
        />,
      );

      doTouchMove(container, 0, 75);
      expect(onChange).toHaveBeenCalled();
      onChange.mockClear();
      fireEvent.touchCancel(document);

      const outsideMove = createEvent.touchMove(document.body, {
        touches: [{ pageX: 25, pageY: 125 }],
      });
      fireEvent(document.body, outsideMove);
      fireEvent.touchEnd(document.body);
      expect(outsideMove.defaultPrevented).toBe(false);
      expect(onChange).not.toHaveBeenCalled();
      expect(onChangeComplete).not.toHaveBeenCalled();

      doTouchMove(container, 0, 50);
      fireEvent.touchEnd(document);
      expect(onChange).toHaveBeenCalled();
      expect(onChangeComplete).toHaveBeenCalledTimes(1);
    } finally {
      spyDom.mockRestore();
    }
  });

  it.each(['mouse', 'touch'])('Stops an active %s drag when disabled', kind => {
    const spyDom = spyElementPrototypes(HTMLElement, {
      getBoundingClientRect: () => ({ x: 0, y: 100, width: 100, height: 100 }),
    });
    const onChange = vi.fn();
    const onChangeComplete = vi.fn();
    const props = { defaultValue: defaultColor, onChange, onChangeComplete };
    try {
      const { container, rerender } = render(<ColorPicker {...props} />);
      const handle = container.querySelector('.rc-color-picker-handler');
      const start = () => {
        if (kind === 'touch') {
          fireEvent.touchStart(handle, {
            touches: [{ pageX: 10, pageY: 120 }],
          });
        } else {
          fireEvent.mouseDown(handle, { clientX: 10, clientY: 120 });
        }
      };
      start();
      expect(onChange).toHaveBeenCalled();
      rerender(<ColorPicker {...props} disabled />);
      onChange.mockClear();
      const move =
        kind === 'touch'
          ? createEvent.touchMove(document, {
              touches: [{ pageX: 75, pageY: 175 }],
            })
          : Object.assign(new Event('mousemove', { cancelable: true }), {
              pageX: 75,
              pageY: 175,
            });
      fireEvent(document, move);
      fireEvent(document, new Event(kind === 'touch' ? 'touchend' : 'mouseup'));
      expect(move.defaultPrevented).toBe(false);
      expect(onChange).not.toHaveBeenCalled();
      expect(onChangeComplete).not.toHaveBeenCalled();

      rerender(<ColorPicker {...props} />);
      start();
      fireEvent(document, new Event(kind === 'touch' ? 'touchend' : 'mouseup'));
      expect(onChange).toHaveBeenCalled();
      expect(onChangeComplete).toHaveBeenCalledTimes(1);
    } finally {
      spyDom.mockRestore();
    }
  });

  it.each(['disabled', 'touchcancel'])(
    'Clears the pending color after %s before a new keyboard interaction',
    cancellation => {
      const spyDom = spyElementPrototypes(HTMLElement, {
        getBoundingClientRect: () => ({
          x: 0,
          y: 100,
          width: 100,
          height: 100,
        }),
      });
      const onChange = vi.fn();
      const onChangeComplete = vi.fn();
      const props = { onChange, onChangeComplete };
      try {
        const { container, rerender } = render(
          <ColorPicker {...props} value="#0000ff" />,
        );
        doTouchMove(container, 10, 50);
        expect(onChange).toHaveBeenCalled();
        if (cancellation === 'disabled') {
          rerender(<ColorPicker {...props} value="#0000ff" disabled />);
        } else {
          fireEvent.touchCancel(document);
        }
        fireEvent.touchEnd(document);
        expect(onChangeComplete).not.toHaveBeenCalled();
        rerender(<ColorPicker {...props} value="#ff0000" />);
        onChange.mockClear();
        const saturation = container.querySelector(
          '.rc-color-picker-select input',
        );
        fireEvent.keyDown(saturation, { key: 'ArrowLeft' });
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange.mock.calls[0][0].toHsb().h).toBe(0);
        fireEvent.keyUp(saturation, { key: 'ArrowLeft' });
        expect(onChangeComplete).toHaveBeenCalledTimes(1);
        expect(onChangeComplete.mock.calls[0][0].toHsb().h).toBe(0);
      } finally {
        spyDom.mockRestore();
      }
    },
  );

  describe('multi-touch drag', () => {
    const touch = (pageX: number) => ({ touches: [{ pageX, pageY: 150 }] });

    // A second finger lands on the palette while the first drag is still
    // active. The move in between re-renders, so the drag handlers change.
    function startTwoTouchDrag(container: HTMLElement) {
      const handler = container.querySelector('.rc-color-picker-handler');
      fireEvent(handler, createEvent.touchStart(handler, touch(10)));
      fireEvent(document, createEvent.touchMove(document, touch(20)));
      fireEvent(handler, createEvent.touchStart(handler, touch(30)));
    }

    let spyDom: ReturnType<typeof spyElementPrototypes>;
    beforeEach(() => {
      spyDom = spyElementPrototypes(HTMLElement, {
        getBoundingClientRect: () => ({
          x: 0,
          y: 100,
          width: 100,
          height: 100,
        }),
      });
    });
    afterEach(() => {
      spyDom.mockRestore();
    });

    it.each(['touchEnd', 'touchCancel'] as const)(
      'keeps the latest drag active after another contact dispatches %s',
      stop => {
        const onChange = vi.fn();
        const onChangeComplete = vi.fn();
        const { container } = render(
          <ColorPicker
            defaultValue={defaultColor}
            onChange={onChange}
            onChangeComplete={onChangeComplete}
          />,
        );
        const handler = container.querySelector('.rc-color-picker-handler');
        const first = { identifier: 7, pageX: 10, pageY: 150 };
        const second = { identifier: 0, pageX: 65, pageY: 150 };
        fireEvent.touchStart(handler, {
          touches: [first],
          changedTouches: [first],
        });
        fireEvent.touchStart(handler, {
          touches: [first, second],
          changedTouches: [second],
        });
        expect(onChange.mock.lastCall[0].toHsb().s).toBeCloseTo(0.65);

        const next = { ...second, pageX: 70 };
        fireEvent.touchMove(document, {
          touches: [first, next],
          changedTouches: [first, next],
        });
        expect(onChange.mock.lastCall[0].toHsb().s).toBeCloseTo(0.7);

        onChange.mockClear();
        fireEvent.touchMove(document, {
          touches: [next, first],
          changedTouches: [first],
        });
        fireEvent[stop](document, {
          touches: [next],
          changedTouches: [first],
        });
        expect(onChange).not.toHaveBeenCalled();
        expect(onChangeComplete).not.toHaveBeenCalled();

        const moved = { ...second, pageX: 80 };
        fireEvent.touchMove(document, {
          touches: [moved],
          changedTouches: [moved],
        });
        fireEvent.touchEnd(document, { touches: [], changedTouches: [moved] });
        expect(onChangeComplete).toHaveBeenCalledTimes(1);
        expect(onChangeComplete.mock.calls[0][0].toHsb().s).toBeCloseTo(0.8);
      },
    );

    it.each(['touch', 'mouse'])('isolates an active %s drag', kind => {
      const onChange = vi.fn();
      const onChangeComplete = vi.fn();
      const { container } = render(
        <ColorPicker
          defaultValue={defaultColor}
          onChange={onChange}
          onChangeComplete={onChangeComplete}
        />,
      );
      const handle = container.querySelector('.rc-color-picker-handler');
      if (kind === 'touch') {
        fireEvent.touchStart(handle, touch(20));
      } else {
        fireEvent.mouseDown(handle, { clientX: 20, clientY: 150 });
      }

      const finish = (input: string) => {
        if (input === 'touch') {
          fireEvent.touchMove(document, touch(80));
          fireEvent.touchEnd(document);
        } else {
          fireEvent.mouseMove(document, { clientX: 80, clientY: 150 });
          fireEvent.mouseUp(document);
        }
      };
      onChange.mockClear();
      finish(kind === 'touch' ? 'mouse' : 'touch');
      expect(onChange).not.toHaveBeenCalled();
      expect(onChangeComplete).not.toHaveBeenCalled();

      finish(kind);
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChangeComplete).toHaveBeenCalledTimes(1);
    });

    it('ignores a touch start with no contact and leaves no listeners behind', () => {
      const onChange = vi.fn();
      const onChangeComplete = vi.fn();
      const { container } = render(
        <ColorPicker
          defaultValue={defaultColor}
          onChange={onChange}
          onChangeComplete={onChangeComplete}
        />,
      );

      fireEvent.touchStart(
        container.querySelector('.rc-color-picker-handler'),
        {
          touches: [],
          changedTouches: [],
        },
      );
      const move = createEvent.touchMove(document, touch(40));
      fireEvent(document, move);
      fireEvent.touchEnd(document);
      expect(move.defaultPrevented).toBe(false);
      expect(onChange).not.toHaveBeenCalled();
      expect(onChangeComplete).not.toHaveBeenCalled();
    });

    it('Should stop listening to touch events after touchend', () => {
      const onChange = vi.fn();
      const onChangeComplete = vi.fn();
      const { container } = render(
        <ColorPicker
          defaultValue={defaultColor}
          onChange={onChange}
          onChangeComplete={onChangeComplete}
        />,
      );

      startTwoTouchDrag(container);

      // Only the new drag should respond; the previous drag's listener
      // must have been removed by the second touchstart.
      onChange.mockClear();
      fireEvent(document, createEvent.touchMove(document, touch(40)));
      expect(onChange).toHaveBeenCalledTimes(1);

      fireEvent.touchEnd(document);
      expect(onChangeComplete).toHaveBeenCalledTimes(1);

      onChange.mockClear();
      const strayMove = createEvent.touchMove(document.body, touch(60));
      fireEvent(document.body, strayMove);
      const strayEnd = createEvent.touchEnd(document.body);
      fireEvent(document.body, strayEnd);

      expect(strayMove.defaultPrevented).toBe(false);
      expect(strayEnd.defaultPrevented).toBe(false);
      expect(onChange).not.toHaveBeenCalled();
      expect(onChangeComplete).toHaveBeenCalledTimes(1);
    });

    it('Should not throw on touch move after unmounting mid-drag', () => {
      const errors: unknown[] = [];
      const onError = (e: ErrorEvent) => {
        errors.push(e.error);
        e.preventDefault();
      };
      window.addEventListener('error', onError);

      try {
        const { container, unmount } = render(
          <ColorPicker defaultValue={defaultColor} />,
        );

        startTwoTouchDrag(container);
        unmount();

        const strayMove = createEvent.touchMove(document.body, touch(60));
        fireEvent(document.body, strayMove);

        expect(strayMove.defaultPrevented).toBe(false);
        expect(errors).toEqual([]);
      } finally {
        window.removeEventListener('error', onError);
      }
    });
  });

  it('Should custom panel work', () => {
    const { container } = render(
      <ColorPicker
        panelRender={panel => <div className="custom-panel">{panel}</div>}
      />,
    );
    expect(container.querySelector('.custom-panel')).toBeTruthy();
    expect(container).toMatchSnapshot();
  });

  it('Should prefixCls work', () => {
    const { container } = render(<ColorPicker prefixCls="test-prefixCls" />);
    expect(container).toMatchSnapshot();
  });

  it.each([
    [0, 100],
    [100, 0],
  ])('ignores a collapsed %i × %i palette during a drag', (width, height) => {
    const onChange = vi.fn();
    const { container } = render(<ColorPicker onChange={onChange} />);
    const palette = container.querySelector('.rc-color-picker-select');
    const handle = palette.querySelector(
      '.rc-color-picker-handler',
    ).parentElement;
    vi.spyOn(handle, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 12, 12),
    );
    const rect = vi.spyOn(palette, 'getBoundingClientRect');
    rect.mockReturnValue(new DOMRect(0, 0, 100, 100));
    fireEvent.mouseDown(palette, { clientX: 20, clientY: 30 });
    expect(onChange).toHaveBeenCalledTimes(1);

    rect.mockReturnValue(new DOMRect(0, 0, width, height));
    fireEvent.mouseMove(document, { clientX: 40, clientY: 50 });
    expect(onChange).toHaveBeenCalledTimes(1);

    rect.mockReturnValue(new DOMRect(0, 0, 100, 100));
    fireEvent.mouseMove(document, { clientX: 60, clientY: 70 });
    fireEvent.mouseUp(document);
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('ignores drags when the handle has no size', () => {
    const onChange = vi.fn();
    const { container } = render(<ColorPicker onChange={onChange} />);
    const palette = container.querySelector('.rc-color-picker-select');
    const handle = palette.querySelector(
      '.rc-color-picker-handler',
    ).parentElement;
    vi.spyOn(palette, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 100, 100),
    );
    vi.spyOn(handle, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 0, 0),
    );

    doMouseMove(container, 0, 9999);
    expect(onChange).not.toHaveBeenCalled();
  });

  it('Should hsb string work', () => {
    const App = () => <ColorPicker value={'hsb(215, 91%, 100%)'} />;
    const { container } = render(<App />);
    expect(
      (container.querySelector('.rc-color-picker-handler') as HTMLElement).style
        .backgroundColor,
    ).toEqual('rgb(23, 120, 255)');
  });

  it('Should rgb string work', () => {
    const App = () => <ColorPicker value={'rgb(23, 120, 255)'} />;
    const { container } = render(<App />);
    expect(
      (container.querySelector('.rc-color-picker-handler') as HTMLElement).style
        .backgroundColor,
    ).toEqual('rgb(23, 120, 255)');
  });

  it('Should hex string work', () => {
    const App = () => <ColorPicker value="#1778ff" />;
    const { container } = render(<App />);
    expect(
      (container.querySelector('.rc-color-picker-handler') as HTMLElement).style
        .backgroundColor,
    ).toEqual('rgb(23, 120, 255)');
  });

  it('Should hsb obj work', () => {
    const App = () => <ColorPicker value={{ h: 215, s: 0.91, b: 1 }} />;
    const { container } = render(<App />);
    expect(
      (container.querySelector('.rc-color-picker-handler') as HTMLElement).style
        .backgroundColor,
    ).toEqual('rgb(23, 120, 255)');
  });

  it('Should rgb obj work', () => {
    const App = () => <ColorPicker value={{ r: 23, g: 120, b: 255 }} />;
    const { container } = render(<App />);
    expect(
      (container.querySelector('.rc-color-picker-handler') as HTMLElement).style
        .backgroundColor,
    ).toEqual('rgb(23, 120, 255)');
  });

  it('Should disabled work', () => {
    const spyDom = spyElementPrototypes(HTMLElement, {
      getBoundingClientRect: () => ({
        x: 0,
        y: 100,
        width: 0,
        height: 0,
      }),
    });
    const handleChange = vi.fn();
    const App = () => <ColorPicker disabled onChange={handleChange} />;
    const { container } = render(<App />);
    expect(
      container.querySelector('.rc-color-picker-panel-disabled'),
    ).toBeTruthy();
    doMouseMove(container, 0, 9999);
    expect(handleChange).toBeCalledTimes(0);

    spyDom.mockRestore();
  });

  it('Should disabled alpha work', () => {
    const spyDom = spyElementPrototypes(HTMLElement, {
      getBoundingClientRect: () => ({
        x: 0,
        y: 100,
        width: 0,
        height: 0,
      }),
    });
    const App = () => <ColorPicker disabledAlpha />;
    const { container } = render(<App />);
    expect(
      container.querySelector('.rc-color-picker-slider-alpha'),
    ).toBeFalsy();
    expect(container).toMatchSnapshot();

    spyDom.mockRestore();
  });

  it('Should onChangeComplete work', () => {
    const handleChange = vi.fn();
    const App = () => <ColorPicker onChangeComplete={handleChange} />;
    const { container } = render(<App />);
    doMouseMove(container, 0, 9999);
    doMouseMove(
      container.querySelector('.rc-color-picker-slider-alpha'),
      0,
      9999,
    );
    doMouseMove(
      container.querySelector('.rc-color-picker-slider-hue'),
      0,
      9999,
    );
    expect(handleChange).toBeCalledTimes(3);
  });

  it('Should keep custom slider completions independent and consume each edit once', () => {
    const sliders: Partial<Record<BaseSliderProps['type'], BaseSliderProps>> =
      {};
    const Slider = (props: BaseSliderProps) => {
      sliders[props.type] = props;
      return null;
    };
    const onChangeComplete = vi.fn();
    const props = { components: { slider: Slider }, onChangeComplete };
    const { rerender } = render(<ColorPicker {...props} value="red" />);
    expect(sliders.alpha).not.toHaveProperty('onDragCancel');
    expect(sliders.hue).not.toHaveProperty('onDragCancel');

    // The same number can be pending on both sliders.
    sliders.alpha.onChange(40);
    sliders.hue.onChange(40);
    rerender(<ColorPicker {...props} value="rgba(0, 0, 255, 0.2)" />);
    sliders.alpha.onChangeComplete(40);
    sliders.hue.onChangeComplete(40);
    sliders.alpha.onChangeComplete(40);

    // A different completion value takes precedence and ends the edit.
    sliders.alpha.onChange(60);
    rerender(<ColorPicker {...props} value="red" />);
    sliders.alpha.onChangeComplete(0);
    sliders.alpha.onChangeComplete(60);
    expect(
      onChangeComplete.mock.calls.map(([color]) => color.toHsbString()),
    ).toEqual([
      'hsba(0, 100%, 100%, 0.40)',
      'hsb(40, 100%, 100%)',
      'hsba(240, 100%, 100%, 0.40)',
      'hsba(0, 100%, 100%, 0)',
      'hsba(0, 100%, 100%, 0.60)',
    ]);
  });

  it.each(['disabledAlpha', 'disabled', 'replacement', 'panel unmount'])(
    'Discards only canceled slider edits after %s',
    reason => {
      const sliders: Partial<Record<BaseSliderProps['type'], BaseSliderProps>> =
        {};
      const Slider = (props: BaseSliderProps) => {
        sliders[props.type] = props;
        return null;
      };
      const onChangeComplete = vi.fn();
      const props = { components: { slider: Slider }, onChangeComplete };
      const { rerender } = render(<ColorPicker {...props} value="red" />);
      sliders.alpha.onChange(40);
      sliders.hue.onChange(40);

      rerender(
        <ColorPicker
          {...props}
          value="red"
          disabledAlpha={reason === 'disabledAlpha'}
          disabled={reason === 'disabled'}
          panelRender={panel => (reason === 'panel unmount' ? <></> : panel)}
        />,
      );
      const slider = reason === 'replacement' ? React.memo(Slider) : Slider;
      rerender(
        <ColorPicker
          {...props}
          components={{ slider }}
          value="rgba(0, 0, 255, 0.2)"
        />,
      );
      sliders.alpha.onChangeComplete(40);
      sliders.hue.onChangeComplete(40);
      expect(
        onChangeComplete.mock.calls.map(([color]) => color.toHsbString()),
      ).toEqual([
        'hsba(240, 100%, 100%, 0.40)',
        reason === 'disabledAlpha'
          ? 'hsb(40, 100%, 100%)'
          : 'hsba(40, 100%, 100%, 0.20)',
      ]);
    },
  );

  it.each([0.4, 0.7])(
    'Uses current alpha %s for a drag without an edit after touchcancel',
    a => {
      const onChange = vi.fn();
      const onChangeComplete = vi.fn();
      const props = { onChange, onChangeComplete };
      const { rerender } = render(<ColorPicker {...props} value="red" />);
      const alpha = screen.getByLabelText('Alpha');
      const spy = spyElementPrototypes(HTMLElement, {
        getBoundingClientRect: () => new DOMRect(0, 0, 100, 100),
      });
      try {
        fireEvent.touchStart(alpha, { touches: [{ pageX: 40, pageY: 0 }] });
        fireEvent.touchCancel(document);
      } finally {
        spy.mockRestore();
      }
      expect(onChange.mock.calls[0][0].toHsbString()).toBe(
        'hsba(0, 100%, 100%, 0.40)',
      );
      expect(onChangeComplete).not.toHaveBeenCalled();

      // With zero-sized bounds the next drag completes without onChange.
      const blue = new Color({ r: 0, g: 0, b: 255, a });
      rerender(<ColorPicker {...props} value={blue} />);
      fireEvent.mouseDown(alpha);
      fireEvent.mouseUp(document);
      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChangeComplete).toHaveBeenCalledTimes(1);
      expect(onChangeComplete.mock.calls[0][0].toHsb()).toEqual(blue.toHsb());
    },
  );

  it.each(['memoized slider touchcancel', 'alpha key change'])(
    'Uses the current color for a drag without an edit after %s',
    reason => {
      const memoized = reason === 'memoized slider touchcancel';
      const replaceAlpha = (panel: React.ReactElement<any>) => {
        const [picker, container] = panel.props.children;
        const [group, block] = container.props.children;
        const [hue, alpha] = group.props.children;
        const nextAlpha = React.cloneElement(alpha, { key: 'new-alpha' });
        const nextGroup = React.cloneElement(group, null, hue, nextAlpha);
        const next = React.cloneElement(container, null, nextGroup, block);
        return React.cloneElement(panel, null, picker, next);
      };
      const onChange = vi.fn();
      const onChangeComplete = vi.fn();
      const components = memoized
        ? { slider: React.memo(DefaultSlider) }
        : undefined;
      const props = { components, onChange, onChangeComplete };
      const { rerender } = render(
        <ColorPicker {...props} value="rgba(255, 0, 0, 0.49)" />,
      );
      const alpha = screen.getByLabelText('Alpha');
      const hue = screen.getByLabelText('Hue');
      let handleHeight = 18;
      const spy = spyElementPrototypes(HTMLElement, {
        getBoundingClientRect(this: HTMLElement) {
          return this.classList.contains('rc-color-picker-slider')
            ? new DOMRect(0, 0, 100, 18)
            : new DOMRect(0, 0, 18, handleHeight);
        },
      });
      try {
        if (memoized) {
          fireEvent.touchStart(alpha, { touches: [{ pageX: 50, pageY: 0 }] });
          fireEvent.touchCancel(document);
        } else {
          fireEvent.keyDown(alpha, { key: 'ArrowRight' });
        }
        expect(onChange.mock.calls[0][0].toHsbString()).toBe(
          'hsba(0, 100%, 100%, 0.50)',
        );

        const blue = new Color('rgba(0, 0, 255, 0.5)');
        rerender(
          <ColorPicker
            {...props}
            value={blue}
            panelRender={memoized ? undefined : replaceAlpha}
          />,
        );
        expect(screen.getByLabelText('Hue')).toBe(hue);
        expect(screen.getByLabelText('Alpha') === alpha).toBe(memoized);
        expect(onChangeComplete).not.toHaveBeenCalled();

        // A non-square handle skips onChange but still completes the drag.
        handleHeight = 12;
        fireEvent.mouseDown(screen.getByLabelText('Alpha'));
        fireEvent.mouseUp(document);
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChangeComplete).toHaveBeenCalledTimes(1);
        expect(onChangeComplete.mock.calls[0][0].toHsb()).toEqual(blue.toHsb());
      } finally {
        spy.mockRestore();
      }
    },
  );

  it.each(['touchcancel', 'key change'])(
    'Keeps a controlled hue drag across an alpha %s',
    reason => {
      const spy = spyElementPrototypes(HTMLElement, {
        getBoundingClientRect: () => new DOMRect(0, 0, 100, 100),
      });
      const onChange = vi.fn();
      const onChangeComplete = vi.fn();
      const KeyedSlider = (props: BaseSliderProps) => (
        <DefaultSlider
          {...props}
          key={props.type === 'alpha' ? props.value : undefined}
        />
      );
      const slider =
        reason === 'touchcancel' ? React.memo(DefaultSlider) : KeyedSlider;
      const props = { components: { slider }, onChange, onChangeComplete };
      try {
        const { rerender } = render(<ColorPicker {...props} value="red" />);
        const hue = screen.getByLabelText('Hue');
        fireEvent.mouseDown(hue, { clientX: 25 });
        rerender(<ColorPicker {...props} value="rgba(0, 0, 255, 0.5)" />);
        fireEvent.mouseMove(document, { clientX: 50 });
        const [edited] = onChange.mock.calls.at(-1);
        expect(edited.toHsbString()).toBe('hsba(180, 100%, 100%, 0.50)');

        const alpha = screen.getByLabelText('Alpha');
        fireEvent.touchStart(alpha, { touches: [{ pageX: 40, pageY: 0 }] });
        // Recomputing hue from the latest controlled value would lose the edit's alpha.
        rerender(<ColorPicker {...props} value="rgba(0, 0, 255, 0.2)" />);
        if (reason === 'touchcancel') {
          fireEvent.touchCancel(document);
        } else {
          expect(screen.getByLabelText('Alpha')).not.toBe(alpha);
          expect(screen.getByLabelText('Hue')).toBe(hue);
        }
        fireEvent.mouseUp(document);
        expect(onChangeComplete).toHaveBeenCalledTimes(1);
        expect(onChangeComplete.mock.calls[0][0].toHsb()).toEqual(
          edited.toHsb(),
        );
      } finally {
        spy.mockRestore();
      }
    },
  );

  it('onDragChange should respect value change', () => {
    const spy = spyElementPrototypes(HTMLElement, {
      getBoundingClientRect: () => ({
        x: 0,
        y: 0,
        width: 100,
        height: 100,
      }),
    });

    let changeInfo: any;
    const onChange = vi.fn();
    const Demo = () => {
      const [value, setValue] = useState(new Color('#163cff'));

      return (
        <>
          <div className="pick-color">{value.toHsbString()}</div>
          <ColorPicker
            onChange={(color, info) => {
              changeInfo = info;

              onChange(color, info);

              let passedColor = color;
              if (info.type !== 'alpha') {
                // bad case, color should be immutable
                passedColor = new Color(color.setA(1));
              }
              setValue(passedColor);
            }}
          />
        </>
      );
    };

    const { container } = render(<Demo />);
    expect(container.querySelector('.pick-color').innerHTML).toBe(
      'hsb(230, 91%, 100%)',
    );

    doMouseMove(
      container.querySelector('.rc-color-picker-slider-alpha'),
      100,
      0,
    );

    expect(container.querySelector('.pick-color').innerHTML).toBe(
      'hsba(215, 91%, 100%, 0)',
    );
    expect(changeInfo).toEqual({ type: 'alpha', value: 0 });

    doMouseMove(container.querySelector('.rc-color-picker-slider-hue'), 0, 50);
    expect(container.querySelector('.pick-color').innerHTML).toBe(
      'hsb(180, 91%, 100%)',
    );
    expect(changeInfo).toEqual({ type: 'hue', value: 180 });

    doMouseMove(
      container.querySelector('.rc-color-picker-slider-hue'),
      50,
      100,
    );
    expect(container.querySelector('.pick-color').innerHTML).toBe(
      'hsb(0, 91%, 100%)',
    );
    expect(changeInfo).toEqual({ type: 'hue', value: 0 });

    spy.mockRestore();
  });

  describe('Accessibility tests', () => {
    const Controlled = (props: Record<string, unknown>) => {
      const [value, setValue] = useState(defaultColor);
      return (
        <>
          <ColorPicker value={value} onChange={setValue} {...props} />
          <div className="pick-color">{value.toHsbString()}</div>
        </>
      );
    };

    // Query by label to find both axes, including the aria-hidden input.
    const getSaturation = () => screen.getAllByLabelText('Color picker')[0];
    const getBrightness = () => screen.getAllByLabelText('Color picker')[1];

    it('Should expose only the focused picker axis to the a11y tree', () => {
      render(<ColorPicker defaultValue={defaultColor} />);

      const [saturation, brightness] = screen.getAllByLabelText('Color picker');

      // Initially only x is tabbable and exposed to screen readers.
      expect(saturation).toHaveAttribute('tabindex', '0');
      expect(saturation).not.toHaveAttribute('aria-hidden', 'true');
      expect(brightness).toHaveAttribute('tabindex', '-1');
      expect(brightness).toHaveAttribute('aria-hidden', 'true');

      // Value keys temporarily expose both axes.
      fireEvent.keyDown(saturation, { key: 'ArrowRight' });
      expect(brightness).not.toHaveAttribute('aria-hidden', 'true');
      fireEvent.keyUp(saturation, { key: 'ArrowRight' });
      expect(brightness).toHaveAttribute('aria-hidden', 'true');
      expect(saturation).not.toHaveAttribute('aria-hidden', 'true');

      // Switching axes moves focus without completing the interaction.
      fireEvent.keyDown(brightness, { key: 'ArrowDown' });
      expect(brightness).toHaveAttribute('tabindex', '0');
      expect(saturation).toHaveAttribute('tabindex', '-1');
      expect(saturation).not.toHaveAttribute('aria-hidden', 'true');

      // Blur hides the inactive axis.
      fireEvent.focusOut(brightness, { relatedTarget: document.body });
      expect(saturation).toHaveAttribute('aria-hidden', 'true');
      expect(brightness).not.toHaveAttribute('aria-hidden', 'true');
    });

    it('Should reveal an axis before moving focus onto it', () => {
      render(<ColorPicker value={defaultColor} />);

      const saturation = getSaturation();
      const brightness = getBrightness();

      // Focus should move after React exposes the target axis.
      const hiddenOnFocus: (string | null)[] = [];
      const record = (event: Event) =>
        hiddenOnFocus.push(
          (event.target as HTMLElement).getAttribute('aria-hidden'),
        );
      document.addEventListener('focusin', record);

      try {
        // Onto the y axis, which starts hidden.
        fireEvent.keyDown(saturation, { key: 'ArrowDown' });
        fireEvent.keyUp(saturation, { key: 'ArrowDown' });
        // Leaving hides the x axis; stepping it again focuses it back.
        fireEvent.focusOut(brightness, { relatedTarget: document.body });
        fireEvent.keyDown(brightness, { key: 'ArrowRight' });
      } finally {
        document.removeEventListener('focusin', record);
      }

      expect(hiddenOnFocus).toEqual(['false', 'false']);
      expect(saturation).toHaveFocus();
    });

    it('Should expose both picker axes to touch screen readers on mobile', () => {
      vi.mocked(useMobile).mockReturnValue(true);

      render(<ColorPicker defaultValue={defaultColor} />);

      // Mobile screen readers need both axes exposed.
      const [saturation, brightness] = screen.getAllByLabelText('Color picker');
      expect(saturation).not.toHaveAttribute('aria-hidden', 'true');
      expect(brightness).not.toHaveAttribute('aria-hidden', 'true');

      // An AT increment on the brightness axis lands like any other.
      fireEvent.change(brightness, { target: { value: '10' } });
      expect(brightness).toHaveValue('10');

      // Nor does the end of an interaction hide either one again.
      fireEvent.focusOut(brightness, { relatedTarget: document.body });
      expect(saturation).not.toHaveAttribute('aria-hidden', 'true');
      expect(brightness).not.toHaveAttribute('aria-hidden', 'true');

      vi.mocked(useMobile).mockReturnValue(false);
    });

    it('Should not hide or untab a 1-D slider', () => {
      render(<ColorPicker defaultValue={defaultColor} />);

      // A single-axis slider stays tabbable and exposed.
      const hue = screen.getByLabelText('Hue');
      expect(hue).toHaveAttribute('tabindex', '0');
      expect(hue).not.toHaveAttribute('aria-hidden', 'true');

      fireEvent.keyDown(hue, { key: 'ArrowRight' });
      expect(hue).toHaveAttribute('tabindex', '0');
      expect(hue).not.toHaveAttribute('aria-hidden', 'true');
    });

    it('Should expose default aria-labels on the handles', () => {
      render(<ColorPicker defaultValue={defaultColor} />);

      // aria-valuetext distinguishes axes with the same accessible name.
      expect(screen.getAllByLabelText('Color picker')).toHaveLength(2);
      expect(screen.getByLabelText('Hue')).toBeTruthy();
      expect(screen.getByLabelText('Alpha')).toBeTruthy();
    });

    it('Should expose saturation and brightness as separate range inputs', () => {
      render(<ColorPicker defaultValue={defaultColor} />);

      // Each range exposes its axis value independently.
      const [saturation, brightness] = screen.getAllByLabelText('Color picker');
      expect(saturation).toHaveAttribute('aria-valuetext', 'Saturation: 91%');
      expect(saturation).toHaveAttribute('aria-roledescription', '2D slider');
      expect(saturation).toHaveAttribute('aria-orientation', 'horizontal');
      expect(brightness).toHaveAttribute('aria-valuetext', 'Brightness: 100%');
      expect(brightness).toHaveAttribute('aria-roledescription', '2D slider');
      expect(brightness).toHaveAttribute('aria-orientation', 'vertical');
    });

    it('Should adjust brightness with Up/Down while on the saturation axis', () => {
      render(<Controlled />);

      const saturation = getSaturation();
      const brightness = getBrightness();
      saturation.focus();

      // Vertical keys adjust brightness even when saturation has focus.
      fireEvent.keyDown(saturation, { key: 'ArrowDown' });

      expect(document.querySelector('.pick-color').innerHTML).toBe(
        'hsb(215, 91%, 99%)',
      );
      // Focus follows the axis that changed.
      expect(brightness).toHaveFocus();
    });

    it('Should keep the 2-D picker a single tab stop (roving tabindex)', () => {
      render(<Controlled />);

      const saturation = getSaturation();
      const brightness = getBrightness();

      // Only the active axis is tabbable.
      expect(saturation).toHaveAttribute('tabindex', '0');
      expect(brightness).toHaveAttribute('tabindex', '-1');

      // Switching direction moves the tab stop onto the adjusted axis.
      fireEvent.keyDown(saturation, { key: 'ArrowDown' });
      expect(brightness).toHaveAttribute('tabindex', '0');
      expect(saturation).toHaveAttribute('tabindex', '-1');
    });

    it('Should describe saturation & brightness via aria-valuetext by default', () => {
      render(<ColorPicker defaultValue={defaultColor} />);

      expect(getSaturation()).toHaveAttribute(
        'aria-valuetext',
        'Saturation: 91%',
      );
      expect(getBrightness()).toHaveAttribute(
        'aria-valuetext',
        'Brightness: 100%',
      );
    });

    it('Should override the aria-labels through the locale prop', () => {
      render(
        <ColorPicker
          defaultValue={defaultColor}
          locale={{
            picker: 'Sélecteur',
            hue: 'Teinte',
            alpha: 'Transparence',
            saturation: 'Sat',
            brightness: 'Lum',
          }}
        />,
      );

      const [saturation, brightness] = screen.getAllByLabelText('Sélecteur');
      expect(screen.getAllByLabelText('Sélecteur')).toHaveLength(2);
      expect(screen.getByLabelText('Teinte')).toBeTruthy();
      expect(screen.getByLabelText('Transparence')).toBeTruthy();
      expect(saturation).toHaveAttribute('aria-valuetext', 'Sat: 91%');
      expect(brightness).toHaveAttribute('aria-valuetext', 'Lum: 100%');
    });

    it('Should expose default aria-labels if locale values are undefined', () => {
      render(
        <ColorPicker
          defaultValue={defaultColor}
          locale={{
            picker: undefined,
            hue: undefined,
            alpha: undefined,
            saturation: undefined,
            brightness: undefined,
          }}
        />,
      );

      const [saturation, brightness] = screen.getAllByLabelText('Color picker');
      expect(screen.getAllByLabelText('Color picker')).toHaveLength(2);
      expect(screen.getByLabelText('Hue')).toBeTruthy();
      expect(screen.getByLabelText('Alpha')).toBeTruthy();
      expect(saturation).toHaveAttribute('aria-valuetext', 'Saturation: 91%');
      expect(brightness).toHaveAttribute('aria-valuetext', 'Brightness: 100%');
    });

    it('Should change brightness with the Down arrow on the brightness axis', () => {
      const onChangeComplete = vi.fn();
      render(<Controlled onChangeComplete={onChangeComplete} />);

      const brightness = getBrightness();
      fireEvent.keyDown(brightness, { key: 'ArrowDown' });
      fireEvent.keyUp(brightness, { key: 'ArrowDown' });

      // brightness starts at 100% and steps down to 99%
      expect(document.querySelector('.pick-color').innerHTML).toBe(
        'hsb(215, 91%, 99%)',
      );
      expect(onChangeComplete).toHaveBeenCalled();
    });

    it('Should operate brightness through its native range control', () => {
      const onChangeComplete = vi.fn();
      render(<Controlled onChangeComplete={onChangeComplete} />);

      const brightness = getBrightness();
      // Simulate an AT value change without keydown.
      fireEvent.change(brightness, { target: { value: '80' } });
      fireEvent.keyUp(brightness, { key: 'ArrowDown' });

      expect(document.querySelector('.pick-color').innerHTML).toBe(
        'hsb(215, 91%, 80%)',
      );
      expect(onChangeComplete).toHaveBeenCalled();
    });

    it('Should not emit changes when the arrow key clamps at a bound', () => {
      const onChange = vi.fn();
      const onChangeComplete = vi.fn();
      render(
        <ColorPicker
          value={defaultColor}
          onChange={onChange}
          onChangeComplete={onChangeComplete}
        />,
      );

      const brightness = getBrightness();
      // brightness is already at 100%, so Up cannot step further.
      fireEvent.keyDown(brightness, { key: 'ArrowUp' });
      fireEvent.keyUp(brightness, { key: 'ArrowUp' });

      // A clamped press emits neither change nor completion.
      expect(onChange).not.toHaveBeenCalled();
      expect(onChangeComplete).not.toHaveBeenCalled();
    });

    it('Should restart a new press from the value a rejecting parent committed', () => {
      const onChange = vi.fn();
      render(<ColorPicker value={defaultColor} onChange={onChange} />);

      const saturation = getSaturation();
      // A rejecting parent makes each new press restart from 91%.
      for (let i = 0; i < 3; i += 1) {
        fireEvent.keyDown(saturation, { key: 'ArrowRight' });
        fireEvent.keyUp(saturation, { key: 'ArrowRight' });
      }

      expect(
        onChange.mock.calls.map(([color]) => Math.round(color.toHsb().s * 100)),
      ).toEqual([92, 92, 92]);
    });

    it('Should advance across separate presses when the parent accepts them', () => {
      render(<Controlled />);

      const saturation = getSaturation();
      // An accepting parent advances across separate presses.
      for (let i = 0; i < 3; i += 1) {
        fireEvent.keyDown(saturation, { key: 'ArrowRight' });
        fireEvent.keyUp(saturation, { key: 'ArrowRight' });
      }

      expect(document.querySelector('.pick-color').innerHTML).toBe(
        'hsb(215, 94%, 100%)',
      );
    });

    it('Should complete an AT set-value action and leave nothing in flight', () => {
      const onChange = vi.fn();
      const onChangeComplete = vi.fn();
      render(
        <ColorPicker
          defaultValue={defaultColor}
          onChange={onChange}
          onChangeComplete={onChangeComplete}
        />,
      );

      const alpha = screen.getByLabelText('Alpha');
      // AT changes complete immediately because no keyup follows.
      fireEvent.change(alpha, { target: { value: '0' } });
      expect(onChangeComplete).toHaveBeenCalledTimes(1);
      expect(onChangeComplete.mock.calls.at(-1)[0].a).toBe(0);

      onChange.mockClear();
      onChangeComplete.mockClear();
      // A later clamped press must not complete the previous AT change again.
      fireEvent.keyDown(alpha, { key: 'ArrowLeft' });
      fireEvent.keyUp(alpha, { key: 'ArrowLeft' });

      expect(onChange).not.toHaveBeenCalled();
      expect(onChangeComplete).not.toHaveBeenCalled();
    });

    it('Should complete a native Home key change once, on key up', () => {
      const onChangeComplete = vi.fn();
      render(
        <ColorPicker
          defaultValue={defaultColor}
          onChangeComplete={onChangeComplete}
        />,
      );

      const alpha = screen.getByLabelText('Alpha');
      // Simulate the native Home change before keyup.
      fireEvent.keyDown(alpha, { key: 'Home' });
      fireEvent.change(alpha, { target: { value: '0' } });
      fireEvent.keyUp(alpha, { key: 'Home' });

      expect(onChangeComplete).toHaveBeenCalledTimes(1);
      expect(onChangeComplete.mock.calls.at(-1)[0].a).toBe(0);
    });

    it('Should complete and reset the interaction when focus leaves mid-press', () => {
      const onChange = vi.fn();
      const onChangeComplete = vi.fn();
      render(
        <ColorPicker
          value={defaultColor}
          onChange={onChange}
          onChangeComplete={onChangeComplete}
        />,
      );

      const saturation = getSaturation();
      // Blur must complete an interrupted key press.
      fireEvent.keyDown(saturation, { key: 'ArrowRight' });
      fireEvent.focusOut(saturation, { relatedTarget: document.body });
      expect(onChangeComplete).toHaveBeenCalledTimes(1);

      // The next press must restart from the controlled 91%.
      fireEvent.focus(saturation);
      fireEvent.keyDown(saturation, { key: 'ArrowRight' });
      fireEvent.keyUp(saturation, { key: 'ArrowRight' });

      expect(
        onChange.mock.calls.map(([color]) => Math.round(color.toHsb().s * 100)),
      ).toEqual([92, 92]);
      expect(
        onChangeComplete.mock.calls.map(([color]) =>
          Math.round(color.toHsb().s * 100),
        ),
      ).toEqual([92, 92]);
    });

    it('Should not complete on blur when nothing is in flight', () => {
      const onChangeComplete = vi.fn();
      render(
        <ColorPicker
          value={defaultColor}
          onChangeComplete={onChangeComplete}
        />,
      );

      const brightness = getBrightness();
      // A clamped press followed by blur must not complete.
      fireEvent.keyDown(brightness, { key: 'ArrowUp' });
      fireEvent.focusOut(brightness, { relatedTarget: document.body });

      // Nor should a plain focus/blur with no press at all.
      fireEvent.focus(brightness);
      fireEvent.focusOut(brightness, { relatedTarget: document.body });

      expect(onChangeComplete).not.toHaveBeenCalled();
    });

    it('Should complete once on blur when both axes are in flight', () => {
      const onChangeComplete = vi.fn();
      render(
        <ColorPicker
          value={defaultColor}
          onChangeComplete={onChangeComplete}
        />,
      );

      const saturation = getSaturation();
      const brightness = getBrightness();
      // Both axes form one color and must complete only once.
      fireEvent.keyDown(brightness, { key: 'ArrowDown' });
      fireEvent.keyDown(saturation, { key: 'ArrowLeft' });
      fireEvent.focusOut(saturation, { relatedTarget: document.body });

      expect(onChangeComplete).toHaveBeenCalledTimes(1);
      expect(onChangeComplete.mock.calls.at(-1)[0].toHsbString()).toBe(
        'hsb(215, 90%, 99%)',
      );
    });

    it('Should complete both axes once when key up ends a 2-D interaction', () => {
      const onChangeComplete = vi.fn();
      render(
        <ColorPicker
          value={defaultColor}
          onChangeComplete={onChangeComplete}
        />,
      );

      const saturation = getSaturation();
      const brightness = getBrightness();
      // Keyup completes both axes together.
      fireEvent.keyDown(brightness, { key: 'ArrowDown' });
      fireEvent.keyDown(saturation, { key: 'ArrowLeft' });
      fireEvent.keyUp(saturation, { key: 'ArrowLeft' });

      expect(onChangeComplete).toHaveBeenCalledTimes(1);
      expect(onChangeComplete.mock.calls.at(-1)[0].toHsbString()).toBe(
        'hsb(215, 90%, 99%)',
      );

      // A subsequent blur must not complete again.
      fireEvent.focusOut(saturation, { relatedTarget: document.body });
      expect(onChangeComplete).toHaveBeenCalledTimes(1);
    });

    it('Should complete a pending axis when the key up axis was clamped', () => {
      const onChangeComplete = vi.fn();
      // Saturation pinned at 0%, so Left cannot step.
      const pinned = new Color({ h: 215, s: 0, b: 1, a: 1 });
      render(
        <ColorPicker value={pinned} onChangeComplete={onChangeComplete} />,
      );

      const saturation = getSaturation();
      const brightness = getBrightness();
      // Complete the pending brightness change even when the focused axis is clamped.
      fireEvent.keyDown(brightness, { key: 'ArrowDown' });
      fireEvent.keyDown(saturation, { key: 'ArrowLeft' });
      fireEvent.keyUp(saturation, { key: 'ArrowLeft' });

      expect(onChangeComplete).toHaveBeenCalledTimes(1);
      expect(onChangeComplete.mock.calls.at(-1)[0].toHsbString()).toBe(
        'hsb(215, 0%, 99%)',
      );

      fireEvent.focusOut(saturation, { relatedTarget: document.body });
      expect(onChangeComplete).toHaveBeenCalledTimes(1);
    });

    it('Should round fractional alpha before stepping', () => {
      const onChange = vi.fn();
      const unaligned = new Color({ h: 215, s: 0.91, b: 1, a: 0.505 });
      render(<ColorPicker value={unaligned} onChange={onChange} />);

      const alpha = screen.getByLabelText('Alpha');
      fireEvent.keyDown(alpha, { key: 'ArrowRight' });
      fireEvent.keyUp(alpha, { key: 'ArrowRight' });
      expect(onChange.mock.calls.at(-1)[1]).toEqual({
        type: 'alpha',
        value: 52,
      });

      fireEvent.keyDown(alpha, { key: 'ArrowLeft' });
      expect(onChange.mock.calls.at(-1)[1]).toEqual({
        type: 'alpha',
        value: 50,
      });
    });

    it('Should increase saturation on the picker (Arrow Right)', () => {
      const onChangeComplete = vi.fn();
      render(<Controlled onChangeComplete={onChangeComplete} />);

      const saturation = getSaturation();
      fireEvent.change(saturation, { target: { value: '92' } });
      fireEvent.keyUp(saturation, { key: 'ArrowRight' });

      // saturation starts at 91% and steps up to 92%
      expect(document.querySelector('.pick-color').innerHTML).toBe(
        'hsb(215, 92%, 100%)',
      );
      expect(onChangeComplete).toHaveBeenCalled();
    });

    it('Should decrease saturation on the picker (Arrow Left)', () => {
      const onChangeComplete = vi.fn();
      render(<Controlled onChangeComplete={onChangeComplete} />);

      const saturation = getSaturation();
      fireEvent.change(saturation, { target: { value: '90' } });
      fireEvent.keyUp(saturation, { key: 'ArrowLeft' });

      // saturation starts at 91% and steps down to 90%
      expect(document.querySelector('.pick-color').innerHTML).toBe(
        'hsb(215, 90%, 100%)',
      );
      expect(onChangeComplete).toHaveBeenCalled();
    });

    // Re-render with a stale controlled value during an interaction.
    const StalePinned = ({ onChangeComplete }: Record<string, unknown>) => {
      const [, force] = useState(0);
      return (
        <ColorPicker
          value={defaultColor}
          onChange={() => force(n => n + 1)}
          onChangeComplete={onChangeComplete as (color: Color) => void}
        />
      );
    };

    it('Should complete the picker with the latest value despite a stale re-render', () => {
      const onChangeComplete = vi.fn();
      render(<StalePinned onChangeComplete={onChangeComplete} />);

      const saturation = getSaturation();
      // Completion must retain 92% after a stale 91% re-render.
      fireEvent.keyDown(saturation, { key: 'ArrowRight' });
      fireEvent.keyUp(saturation, { key: 'ArrowRight' });

      const [completedColor] = onChangeComplete.mock.calls.at(-1);
      expect(completedColor.toHsbString()).toBe('hsb(215, 92%, 100%)');
    });

    it('Should complete a slider with the latest value despite a stale re-render', () => {
      const onChangeComplete = vi.fn();
      render(<StalePinned onChangeComplete={onChangeComplete} />);

      const hue = screen.getByLabelText('Hue');
      // ArrowRight steps hue 215 -> 216 while the prop is pinned at 215.
      fireEvent.keyDown(hue, { key: 'ArrowRight' });
      fireEvent.keyUp(hue, { key: 'ArrowRight' });

      const [completedColor] = onChangeComplete.mock.calls.at(-1);
      expect(completedColor.getHue()).toBe(216);
    });

    it.each([
      ['Alpha', 'keyup'],
      ['Alpha', 'blur'],
      ['Hue', 'keyup'],
      ['Hue', 'blur'],
    ])(
      'Should complete the last edited %s color on %s after a controlled value change',
      (label, end) => {
        const onChange = vi.fn();
        const onChangeComplete = vi.fn();
        const props = { onChange, onChangeComplete };
        const { rerender } = render(
          <ColorPicker {...props} value="rgba(255, 0, 0, 0.5)" />,
        );
        const slider = screen.getByLabelText(label);
        const key = { key: 'ArrowRight' };
        fireEvent.keyDown(slider, key);
        const isHue = label === 'Hue';
        if (isHue) {
          fireEvent.keyDown(slider, { ...key, repeat: true });
        }
        const [edited] = onChange.mock.calls.at(-1);
        expect(edited.toHsb()).toEqual(
          isHue ? { h: 2, s: 1, b: 1, a: 0.5 } : { h: 0, s: 1, b: 1, a: 0.51 },
        );

        rerender(<ColorPicker {...props} value="rgba(0, 0, 255, 0.2)" />);
        expect(onChangeComplete).not.toHaveBeenCalled();
        if (end === 'blur') {
          fireEvent.focusOut(slider, { relatedTarget: document.body });
        } else {
          fireEvent.keyUp(slider, key);
        }
        expect(onChangeComplete).toHaveBeenCalledTimes(1);
        expect(onChangeComplete.mock.calls[0][0].toHsb()).toEqual(
          edited.toHsb(),
        );

        fireEvent.keyDown(slider, key);
        fireEvent.keyUp(slider, key);
        expect(onChangeComplete).toHaveBeenCalledTimes(2);
        expect(onChangeComplete.mock.calls[1][0].toHsb()).toEqual(
          isHue
            ? { h: 241, s: 1, b: 1, a: 0.2 }
            : { h: 240, s: 1, b: 1, a: 0.21 },
        );
      },
    );

    it('Should step from the latest value on rapid saturation presses', () => {
      render(<Controlled />);

      const saturation = getSaturation();

      // Batched presses must accumulate: 91% -> 89%.
      act(() => {
        saturation.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }),
        );
        saturation.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }),
        );
      });

      expect(document.querySelector('.pick-color').innerHTML).toBe(
        'hsb(215, 89%, 100%)',
      );
    });

    it('Should step from the latest value on rapid brightness presses', () => {
      render(<Controlled />);

      const brightness = getBrightness();

      // Batched presses must accumulate: 100% -> 98%.
      act(() => {
        brightness.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
        );
        brightness.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
        );
      });

      expect(document.querySelector('.pick-color').innerHTML).toBe(
        'hsb(215, 91%, 98%)',
      );
    });

    it('Should step from the latest value on rapid saturation and brightness presses', () => {
      render(<Controlled />);

      const saturation = getSaturation();
      const brightness = getBrightness();

      // Batched changes must preserve both axes.
      act(() => {
        brightness.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
        );
        saturation.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }),
        );
      });

      expect(document.querySelector('.pick-color').innerHTML).toBe(
        'hsb(215, 90%, 99%)',
      );
    });

    it('Should change hue when the hue slider value changes via keyboard', () => {
      const onChangeComplete = vi.fn();
      render(<Controlled onChangeComplete={onChangeComplete} />);

      const hue = screen.getByLabelText('Hue');
      fireEvent.change(hue, { target: { value: '100' } });
      fireEvent.keyUp(hue, { key: 'ArrowRight' });

      expect(document.querySelector('.pick-color').innerHTML).toBe(
        'hsb(100, 91%, 100%)',
      );
      expect(onChangeComplete).toHaveBeenCalled();
    });

    it('Should change alpha when the alpha slider value changes via keyboard', () => {
      const onChangeComplete = vi.fn();
      render(<Controlled onChangeComplete={onChangeComplete} />);

      const alpha = screen.getByLabelText('Alpha');
      fireEvent.change(alpha, { target: { value: '50' } });
      fireEvent.keyUp(alpha, { key: 'ArrowRight' });

      expect(document.querySelector('.pick-color').innerHTML).toBe(
        'hsba(215, 91%, 100%, 0.50)',
      );
      expect(onChangeComplete).toHaveBeenCalled();
    });

    it('Should ignore keys that do not change the value', () => {
      const onChange = vi.fn();
      const onChangeComplete = vi.fn();
      render(
        <ColorPicker
          defaultValue={defaultColor}
          onChange={onChange}
          onChangeComplete={onChangeComplete}
        />,
      );

      const saturation = getSaturation();
      // A non-value key (e.g. Tab) must neither step (keydown) nor commit (keyup).
      fireEvent.keyDown(saturation, { key: 'Tab' });
      fireEvent.keyUp(saturation, { key: 'Tab' });

      expect(onChange).not.toHaveBeenCalled();
      expect(onChangeComplete).not.toHaveBeenCalled();
    });

    it('Should increase saturation with the Right arrow on the picker', () => {
      render(<Controlled />);

      const saturation = getSaturation();
      fireEvent.keyDown(saturation, { key: 'ArrowRight' });

      // saturation steps 91% -> 92%
      expect(document.querySelector('.pick-color').innerHTML).toBe(
        'hsb(215, 92%, 100%)',
      );
    });

    it('Should step a 1-D slider with the Up/Down arrows', () => {
      render(<Controlled />);

      const hue = screen.getByLabelText('Hue');
      // No vertical axis on a slider, so Up/Down drive its single (hue) axis.
      fireEvent.keyDown(hue, { key: 'ArrowUp' });
      expect(document.querySelector('.pick-color').innerHTML).toBe(
        'hsb(216, 91%, 100%)',
      );

      fireEvent.keyDown(hue, { key: 'ArrowDown' });
      expect(document.querySelector('.pick-color').innerHTML).toBe(
        'hsb(215, 91%, 100%)',
      );
    });

    it('Should defer onChangeComplete until keyup for native range keys', () => {
      const onChange = vi.fn();
      const onChangeComplete = vi.fn();
      render(
        <ColorPicker
          defaultValue={defaultColor}
          onChange={onChange}
          onChangeComplete={onChangeComplete}
        />,
      );

      const hue = screen.getByLabelText('Hue') as HTMLInputElement;
      const valueSetter = Object.getOwnPropertyDescriptor(
        HTMLInputElement.prototype,
        'value',
      )?.set;

      // In browsers, native range input fires before React commits keyPressing state.
      act(() => {
        hue.dispatchEvent(
          new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true }),
        );
        valueSetter?.call(hue, '180');
        hue.dispatchEvent(new Event('input', { bubbles: true }));
      });

      expect(onChange).toHaveBeenCalledTimes(1);
      expect(onChangeComplete).not.toHaveBeenCalled();

      fireEvent.change(hue, { target: { value: '150' } });
      expect(onChangeComplete).not.toHaveBeenCalled();

      fireEvent.keyUp(hue, { key: 'PageDown' });
      expect(onChangeComplete).toHaveBeenCalledTimes(1);
      expect(onChangeComplete.mock.calls[0][0].getHue()).toBe(150);
    });
  });
});
