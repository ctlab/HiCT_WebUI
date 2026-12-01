/*
 Copyright (c) 2021-2026 Aleksandr Serdiukov, Anton Zamyatin, Aleksandr Sinitsyn, Vitalii Dravgelis and Computer Technologies Laboratory ITMO University team.

 Permission is hereby granted, free of charge, to any person obtaining a copy of
 this software and associated documentation files (the "Software"), to deal in
 the Software without restriction, including without limitation the rights to
 use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of
 the Software, and to permit persons to whom the Software is furnished to do so,
 subject to the following conditions:

 The above copyright notice and this permission notice shall be included in all
 copies or substantial portions of the Software.

 THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS
 FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR
 COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER
 IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN
 CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
 */

import { ColorTranslator } from "colortranslator";
import MultiStopGradient, { type GradientStop } from "./MultiStopGradient";
import SimpleLinearGradient from "./SimpleLinearGradient";

export const layerColorPresets = {
  Black: ["#00000000", "#000000"],
  "Blue–Yellow–Red": ["#2c7bb6", "#ffffbf", "#d7191c"],
  "White–Blue–Red": ["#ffffff", "#2c7bb6", "#d7191c"],
  Viridis: ["#440154", "#3b528b", "#21918c", "#5ec962", "#fde725"],
  Red: ["#ffffff", "#a70327"],
  Blue: ["#2563eb00", "#2563eb"],
  Grey: ["#ffffff", "#000000"],
} as const;

export type LayerColorPreset = keyof typeof layerColorPresets;
export type LayerGradient = SimpleLinearGradient | MultiStopGradient;

export function colorsForLayerPreset(preset: LayerColorPreset): GradientStop[] {
  const colors = layerColorPresets[preset];
  return colors.map((value, index) => ({
    position: index / (colors.length - 1),
    color: new ColorTranslator(value, { legacyCSS: true }),
  }));
}

export function stopsForLayerGradient(gradient: LayerGradient): readonly GradientStop[] {
  if (gradient instanceof MultiStopGradient) return gradient.stops;
  if (gradient.palette === "viridis") {
    const stops = colorsForLayerPreset("Viridis");
    stops[0] = { position: 0, color: gradient.startColorRGBA };
    return stops;
  }
  return [{ position: 0, color: gradient.startColorRGBA }, { position: 1, color: gradient.endColorRGBA }];
}

export function sameLayerGradientStops(a: readonly GradientStop[], b: readonly GradientStop[]): boolean {
  return a.length === b.length && a.every((stop, index) =>
    stop.position === b[index].position && stop.color.HEXA.toLowerCase() === b[index].color.HEXA.toLowerCase());
}

export function colorAtLayerStop(stops: readonly GradientStop[], position: number): ColorTranslator {
  const first = stops[0];
  if (position <= first.position) return first.color;
  const index = stops.findIndex(stop => position <= stop.position);
  if (index < 0) return stops[stops.length - 1].color;
  const left = stops[index - 1];
  const right = stops[index];
  const fraction = (position - left.position) / (right.position - left.position);
  const blend = (a: number, b: number) => a + (b - a) * fraction;
  return new ColorTranslator({
    R: Math.round(blend(left.color.R, right.color.R)),
    G: Math.round(blend(left.color.G, right.color.G)),
    B: Math.round(blend(left.color.B, right.color.B)),
    A: blend(left.color.A, right.color.A),
  }, { legacyCSS: true });
}
