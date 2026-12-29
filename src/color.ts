import type { ColorInput, HSV } from '@ant-design/fast-color';
import { FastColor } from '@ant-design/fast-color';
import type { ColorGenInput, HSB } from './interface';

export const getRoundNumber = (value: number) => Math.round(Number(value || 0));

const toRgbChannel = (value: number | string) =>
  typeof value === 'string' && value.trim().endsWith('%')
    ? Math.round((parseFloat(value) / 100) * 255)
    : Number(value);

const convertHsb2Hsv = (color: ColorGenInput): ColorInput => {
  if (typeof color === 'number') {
    return { r: color >> 16, g: (color & 0xff00) >> 8, b: color & 0xff };
  }
  if (color instanceof FastColor) {
    return color;
  }

  if (color && typeof color === 'object' && 'h' in color && 'b' in color) {
    const { b, ...resets } = color as HSB;
    return {
      ...resets,
      v: b,
    } as HSV;
  }
  if (
    color &&
    typeof color === 'object' &&
    'r' in color &&
    'g' in color &&
    'b' in color
  ) {
    return {
      r: toRgbChannel(color.r),
      g: toRgbChannel(color.g),
      b: toRgbChannel(color.b),
      a: 'a' in color ? color.a : undefined,
    };
  }
  if (typeof color === 'string' && /hsb/i.test(color)) {
    return color.replace(/hsb/i, 'hsv');
  }
  return color as ColorInput;
};

export class Color extends FastColor {
  constructor(color: ColorGenInput) {
    super(convertHsb2Hsv(color));
  }

  toHsbString() {
    const hsb = this.toHsb();
    const saturation = getRoundNumber(hsb.s * 100);
    const lightness = getRoundNumber(hsb.b * 100);
    const hue = getRoundNumber(hsb.h);
    const alpha = hsb.a;
    const hsbString = `hsb(${hue}, ${saturation}%, ${lightness}%)`;
    const hsbaString = `hsba(${hue}, ${saturation}%, ${lightness}%, ${alpha.toFixed(
      alpha === 0 ? 0 : 2,
    )})`;
    return alpha === 1 ? hsbString : hsbaString;
  }

  toHsb() {
    const { v, ...resets } = this.toHsv();
    return {
      ...resets,
      b: v,
      a: this.a,
    };
  }
}
