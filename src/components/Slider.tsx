import React, { useRef } from 'react';
import useColorDrag from '../hooks/useColorDrag';
import type { HsbaColorType, TransformOffset } from '../interface';
import Palette from './Palette';

import { useEvent, useLayoutEffect } from '@rc-component/util';
import { clsx } from 'clsx';
import { Color } from '../color';
import { calcOffset, calculateColor } from '../util';
import Gradient from './Gradient';
import Handler from './Handler';
import Transform from './Transform';

export interface BaseSliderProps {
  prefixCls: string;
  colors: { percent: number; color: string }[];
  min?: number;
  max?: number;
  value: number;
  disabled: boolean;
  onChange: (value: number) => void;
  onChangeComplete: (value: number) => void;
  type: HsbaColorType;
  color: Color;
  'aria-label'?: string;
}

export const SliderEditContext = React.createContext<
  ((type: HsbaColorType) => void) | null
>(null);

const Slider: React.FC<
  BaseSliderProps & { onDragCancel?: () => void }
> = props => {
  const {
    prefixCls,
    colors,
    disabled,
    onChange,
    onChangeComplete,
    onDragCancel,
    color,
    type,
    min,
    max,
    value,
    'aria-label': ariaLabel,
  } = props;

  const sliderRef = useRef<HTMLDivElement>(null);
  const transformRef = useRef<HTMLDivElement>(null);
  const colorRef = useRef<Color | null>(null);

  // A wrapped slider can be canceled or remounted independently of its group.
  const clearEdit = React.useContext(SliderEditContext);
  const cancelEdit = React.useCallback(
    () => clearEdit?.(type),
    [clearEdit, type],
  );
  useLayoutEffect(() => cancelEdit, [cancelEdit]);

  const getValue = (c: Color) => {
    return type === 'hue' ? c.getHue() : c.a * 100;
  };

  const onDragChange = useEvent((offsetValue: TransformOffset) => {
    const calcColor = calculateColor({
      offset: offsetValue,
      targetRef: transformRef,
      containerRef: sliderRef,
      color,
      type,
    });

    colorRef.current = calcColor;
    onChange(getValue(calcColor));
  });

  const cancelDrag = useEvent(() => {
    colorRef.current = null;
    (onDragCancel ?? cancelEdit)();
  });

  const [offset, dragStartHandle] = useColorDrag({
    color,
    targetRef: transformRef,
    containerRef: sliderRef,
    calculate: () => calcOffset(color, type),
    onDragChange,
    onDragChangeComplete() {
      const latest = colorRef.current ?? color;
      colorRef.current = null;
      onChangeComplete(getValue(latest));
    },
    onDragCancel: cancelDrag,
    direction: 'x',
    disabledDrag: disabled,
  });

  const handleColor = React.useMemo(() => {
    if (type === 'hue') {
      const hsb = color.toHsb();
      hsb.s = 1;
      hsb.b = 1;
      hsb.a = 1;

      const lightColor = new Color(hsb);
      return lightColor;
    }

    return color;
  }, [color, type]);

  // ========================= Gradient =========================
  const gradientList = React.useMemo(
    () => colors.map(info => `${info.color} ${info.percent}%`),
    [colors],
  );

  // ========================== Render ==========================
  return (
    <div
      ref={sliderRef}
      className={clsx(`${prefixCls}-slider`, `${prefixCls}-slider-${type}`)}
      onMouseDown={dragStartHandle}
      onTouchStart={dragStartHandle}
    >
      <Palette prefixCls={prefixCls}>
        <Transform x={offset.x} y={offset.y} ref={transformRef}>
          <Handler
            size="small"
            color={handleColor.toHexString()}
            prefixCls={prefixCls}
            disabled={disabled}
            x={{
              'aria-label': ariaLabel,
              min,
              max,
              value,
              onChange,
              onChangeComplete,
            }}
          />
        </Transform>
        <Gradient colors={gradientList} type={type} prefixCls={prefixCls} />
      </Palette>
    </div>
  );
};

export default Slider;
