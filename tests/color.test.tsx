import { Color } from '../src';

describe('ColorPicker.Color', () => {
  it('converts string RGB channels like their numeric equivalents', () => {
    const color = new Color({ r: '255', g: '16', b: '32' });
    expect(color.toHexString()).toBe('#ff1020');
    expect(color.toHsb()).toEqual(new Color('#ff1020').toHsb());
  });

  it('preserves alpha when RGB channels mix numbers and strings', () => {
    const color = new Color({ r: '16', g: 128, b: '255', a: 0.5 });
    expect(color.toRgb()).toEqual({ r: 16, g: 128, b: 255, a: 0.5 });
  });

  it('converts percentage RGB channels like an rgb() string', () => {
    const color = new Color({ r: '100%', g: '50%', b: '0%' });
    expect(color.toRgb()).toEqual(new Color('rgb(100%, 50%, 0%)').toRgb());
  });

  it('Not break of color', () => {
    const oriColor = new Color('#FF0000');
    const nextColor = new Color(oriColor);

    expect(oriColor.toHexString()).toEqual(nextColor.toHexString());
  });

  it('should parse case-insensitive hsb and hsba strings', () => {
    const upperHsb = new Color('HSB(120, 100%, 100%)');
    expect(upperHsb.isValid).toBe(true);
    expect(upperHsb.toHexString()).toEqual('#00ff00');

    const mixedHsba = new Color('HsBa(240, 100%, 100%, 0.5)');
    expect(mixedHsba.isValid).toBe(true);
    expect(mixedHsba.toRgbString()).toEqual('rgba(0,0,255,0.5)');
  });
});
