import { Color } from '../src';

describe('ColorPicker.Color', () => {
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
