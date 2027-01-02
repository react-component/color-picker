import type { CSSProperties } from 'react';
import React, { forwardRef, useMemo } from 'react';
import { ColorPickerPrefixCls, defaultColor } from './util';

import { useLayoutEffect } from '@rc-component/util';
import { clsx } from 'clsx';
import { Color } from './color';
import ColorBlock from './components/ColorBlock';
import Picker from './components/Picker';
import DefaultSlider, { SliderEditContext } from './components/Slider';
import useColorState from './hooks/useColorState';
import useComponent, { type Components } from './hooks/useComponent';
import type {
  BaseColorPickerProps,
  ColorGenInput,
  HsbaColorType,
} from './interface';

type PendingSliderEdits = Partial<
  Record<HsbaColorType, { value: number; color: Color }>
>;

const defaultLocale: Required<BaseColorPickerProps>['locale'] = {
  picker: 'Color picker',
  pickerDescription: '2D slider',
  hue: 'Hue',
  alpha: 'Alpha',
  saturation: 'Saturation',
  brightness: 'Brightness',
};

const HUE_COLORS = [
  {
    color: 'rgb(255, 0, 0)',
    percent: 0,
  },
  {
    color: 'rgb(255, 255, 0)',
    percent: 17,
  },
  {
    color: 'rgb(0, 255, 0)',
    percent: 33,
  },
  {
    color: 'rgb(0, 255, 255)',
    percent: 50,
  },
  {
    color: 'rgb(0, 0, 255)',
    percent: 67,
  },
  {
    color: 'rgb(255, 0, 255)',
    percent: 83,
  },
  {
    color: 'rgb(255, 0, 0)',
    percent: 100,
  },
];

export interface ColorPickerProps extends Omit<BaseColorPickerProps, 'color'> {
  value?: ColorGenInput;
  defaultValue?: ColorGenInput;
  className?: string;
  style?: CSSProperties;
  /** Get panel element  */
  panelRender?: (panel: React.ReactElement) => React.ReactElement;
  /** Disabled alpha selection */
  disabledAlpha?: boolean;
  components?: Components;
}

const ColorPicker = forwardRef<HTMLDivElement, ColorPickerProps>(
  (props, ref) => {
    const {
      value,
      defaultValue,
      prefixCls = ColorPickerPrefixCls,
      onChange,
      onChangeComplete,
      className,
      style,
      panelRender,
      disabledAlpha = false,
      disabled = false,
      components,
      locale,
    } = props;

    const mergedLocale = useMemo(
      () =>
        Object.fromEntries(
          Object.entries(defaultLocale).map(([key, value]) => [
            key,
            locale?.[key as keyof typeof defaultLocale] ?? value,
          ]),
        ) as typeof defaultLocale,
      [locale],
    );

    // ========================== Components ==========================
    const [Slider] = useComponent(components);

    // ============================ Color =============================
    const [colorValue, setColorValue] = useColorState(
      defaultValue || defaultValue === 0 ? defaultValue : defaultColor,
      value,
    );
    const alphaColor = useMemo(
      () => colorValue.setA(1).toRgbString(),
      [colorValue],
    );

    // ============================ Events ============================
    const handleChange: BaseColorPickerProps['onChange'] = (data, type) => {
      if (value === undefined) {
        setColorValue(data);
      }
      onChange?.(data, type);
    };

    // Convert
    const getHueColor = (hue: number) => new Color(colorValue.setHue(hue));

    const getAlphaColor = (alpha: number) =>
      new Color(colorValue.setA(alpha / 100));

    // A controlled value can change between a slider edit and its completion.
    const pending = React.useRef<PendingSliderEdits>({});
    const clearEdit = React.useCallback((type: HsbaColorType) => {
      delete pending.current[type];
    }, []);

    // panelRender can also remove the whole group without unmounting ColorPicker.
    const clearEdits = React.useCallback((node?: HTMLDivElement | null) => {
      if (!node) {
        pending.current = {};
      }
    }, []);
    useLayoutEffect(() => clearEdits, [Slider, disabled, clearEdits]);
    useLayoutEffect(() => {
      if (disabledAlpha) {
        clearEdit('alpha');
      }
    }, [disabledAlpha, clearEdit]);

    const getSliderEvents = (
      type: HsbaColorType,
      getColor: (value: number) => Color,
    ) => ({
      ...(Slider === DefaultSlider && {
        onDragCancel: () => clearEdit(type),
      }),
      onChange: (next: number) => {
        const color = getColor(next);
        pending.current[type] = { value: next, color };
        handleChange(color, { type, value: next });
      },
      onChangeComplete: (next: number) => {
        const edit = pending.current[type];
        clearEdit(type);
        // A custom slider can also complete with its own value.
        onChangeComplete?.(edit?.value === next ? edit.color : getColor(next));
      },
    });

    // ============================ Render ============================
    const mergeCls = clsx(`${prefixCls}-panel`, className, {
      [`${prefixCls}-panel-disabled`]: disabled,
    });

    const sharedSliderProps = {
      prefixCls,
      disabled,
      color: colorValue,
    };

    const defaultPanel = (
      <>
        <Picker
          onChange={handleChange}
          {...sharedSliderProps}
          locale={mergedLocale}
          onChangeComplete={onChangeComplete}
        />
        <div className={`${prefixCls}-slider-container`}>
          <div
            ref={clearEdits}
            className={clsx(`${prefixCls}-slider-group`, {
              [`${prefixCls}-slider-group-disabled-alpha`]: disabledAlpha,
            })}
          >
            <Slider
              {...sharedSliderProps}
              type="hue"
              colors={HUE_COLORS}
              max={359}
              value={colorValue.getHue()}
              {...getSliderEvents('hue', getHueColor)}
              aria-label={mergedLocale.hue}
            />
            {!disabledAlpha && (
              <Slider
                {...sharedSliderProps}
                type="alpha"
                colors={[
                  { percent: 0, color: 'rgba(255, 0, 4, 0)' },
                  { percent: 100, color: alphaColor },
                ]}
                value={colorValue.a * 100}
                {...getSliderEvents('alpha', getAlphaColor)}
                aria-label={mergedLocale.alpha}
              />
            )}
          </div>
          <ColorBlock color={colorValue.toRgbString()} prefixCls={prefixCls} />
        </div>
      </>
    );

    return (
      <div className={mergeCls} style={style} ref={ref}>
        <SliderEditContext.Provider value={clearEdit}>
          {typeof panelRender === 'function'
            ? panelRender(defaultPanel)
            : defaultPanel}
        </SliderEditContext.Provider>
      </div>
    );
  },
);

if (process.env.NODE_ENV !== 'production') {
  ColorPicker.displayName = 'ColorPicker';
}

export default ColorPicker;
