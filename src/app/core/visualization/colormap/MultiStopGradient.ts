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
import { validateColorGamma, validatedCurve, validatedCurveMode, type CurveMode } from "../colorMidpoint";
import Colormap from "./Colormap";

export type GradientStop = Readonly<{ position: number; color: ColorTranslator }>;

export default class MultiStopGradient extends Colormap {
  readonly stops: readonly GradientStop[];
  readonly curve?: number[];
  readonly curveMode?: CurveMode;

  constructor(
    stops: readonly GradientStop[],
    readonly minSignal: number,
    readonly maxSignal: number,
    readonly transparentBelowLower: boolean,
    readonly gamma = 1,
    curve?: unknown,
    curveMode?: unknown
  ) {
    super("MultiStopGradient");
    if (!Number.isFinite(minSignal) || !Number.isFinite(maxSignal - minSignal) || maxSignal <= minSignal)
      throw new Error("Signal range must be finite and positive.");
    if (stops.length < 2 || stops.length > 5) throw new Error("Use two to five gradient stops.");
    stops.forEach(({ position }, index) => {
      if (!(position >= 0 && position <= 1) || (index > 0 && position <= stops[index - 1].position))
        throw new Error("Gradient stops must be in increasing order.");
    });
    this.stops = stops.map(stop => ({ ...stop }));
    validateColorGamma(gamma);
    if (curve != null) this.curve = validatedCurve(curve);
    this.curveMode = validatedCurveMode(curveMode);
  }

  static fromWire(raw: Record<string, unknown>): MultiStopGradient {
    if (!Array.isArray(raw.stops)) throw new Error("Expected gradient stops.");
    const stops = raw.stops.map((entry: unknown) => {
      if (!entry || typeof entry !== "object") throw new Error("Invalid gradient stop.");
      const { position, colorRGBAString } = entry as Record<string, unknown>;
      if (typeof position !== "number" || typeof colorRGBAString !== "string" || colorRGBAString.length > 128)
        throw new Error("Invalid gradient stop.");
      return { position, color: new ColorTranslator(colorRGBAString, { legacyCSS: true }) };
    });
    if (typeof raw.minSignal !== "number" || typeof raw.maxSignal !== "number")
      throw new Error("Missing gradient signal limits.");
    return new MultiStopGradient(stops, raw.minSignal, raw.maxSignal, raw.transparentBelowLower === true,
      raw.gamma === undefined ? 1 : Number(raw.gamma), raw.curve, raw.curveMode);
  }

  toWire(): Record<string, unknown> {
    return {
      colormapType: this.colormapType,
      stops: this.stops.map(({ position, color: { R, G, B, A } }) =>
        ({ position, colorRGBAString: `rgba(${R},${G},${B},${A.toFixed(6)})` })),
      minSignal: this.minSignal, maxSignal: this.maxSignal,
      transparentBelowLower: this.transparentBelowLower,
      ...(this.gamma !== 1 ? { gamma: this.gamma } : {}),
      ...(this.curve ? { curve: this.curve } : {}),
      ...(this.curveMode ? { curveMode: this.curveMode } : {}),
    };
  }
}
