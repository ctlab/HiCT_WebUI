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

"use strict";

import binarySearch from "binary-search";
import bounds from "binary-search-bounds";
import CommonUtils from "@/CommonUtils";
import { ContigDirection, ContigHideType } from "../domain/common";
import type { ContigDescriptor } from "../domain/ContigDescriptor";
import { markRaw, toRaw } from "vue";

export default class ContigDimensionHolder {
  public contig_count = 0;
  private contigOrder: number[] = markRaw([]);
  public readonly resolutions: number[] = markRaw([]);

  public contigDescriptors: ContigDescriptor[] = [];
  private readonly ensuredResolutions = new Set<number>();
  private readonly nativeResolutions = new Set<number>();
  private readonly changeListeners = new Set<() => void>();
  private sourceDescriptors: ContigDescriptor[] = [];
  private finestNativeBp = Infinity;
  private sequenceCoordinates = false;
  private nativeCoordinates?: ContigDimensionHolder;
  private sequencePreview?: ContigDimensionHolder;

  public get contigIdToOrd(): number[] {
    return this.contigOrder;
  }

  public get usesSequenceCoordinates(): boolean {
    return this.sequenceCoordinates;
  }

  /** Native matrix axes remain available when the display uses one coordinate per base. */
  public getNativeCoordinates(): ContigDimensionHolder {
    return this.nativeCoordinates ?? this;
  }

  /** Look-ahead zoom guidance must not mutate the current view before its coordinate transition. */
  public getSequenceCoordinates(): ContigDimensionHolder {
    if (this.sequenceCoordinates) return this;
    if (!this.sequencePreview) {
      const native = markRaw(new ContigDimensionHolder(this.sourceDescriptors));
      const sequence = markRaw(new ContigDimensionHolder(undefined));
      sequence.sequenceCoordinates = true;
      sequence.sourceDescriptors = native.sourceDescriptors;
      sequence.nativeCoordinates = native;
      sequence.useCoordinateLayout(native);
      sequence.contigDescriptors = markRaw(sequence.displayDescriptors(this.sourceDescriptors));
      if (sequence.contig_count) {
        const offsets = new Array<number>(sequence.contig_count + 1);
        offsets[0] = 0;
        sequence.contigDescriptors.forEach((descriptor, index) => {
          offsets[index + 1] = offsets[index] + (descriptor.contigLengthBins.get(1) ?? 0);
        });
        if (!sequence.nativeResolutions.has(1)) sequence.resolutions.push(1);
        sequence.nativeResolutions.add(1);
        sequence.prefix_sum_bins = markRaw(new Map(native.prefix_sum_bins).set(1, offsets));
        sequence.prefix_sum_px = markRaw(new Map(native.prefix_sum_px).set(1, offsets));
      }
      this.sequencePreview = sequence;
    }
    return this.sequencePreview;
  }

  public setSequenceCoordinates(enabled: boolean): void {
    if (enabled === this.sequenceCoordinates) return;
    const prepared = enabled ? this.getSequenceCoordinates() : this.nativeCoordinates;
    this.sequenceCoordinates = enabled;
    if (!prepared || prepared.resolutions.length !== prepared.nativeResolutions.size) {
      this.updateContigData(this.sourceDescriptors);
      return;
    }
    // The zoom anchor already looked up the target grid. Install that layout
    // in the live holder instead of cloning and summing every contig again.
    this.sequencePreview = undefined;
    this.nativeCoordinates = enabled ? prepared.nativeCoordinates : undefined;
    this.useCoordinateLayout(prepared);
    this.notifyCoordinateChange();
  }

  private useCoordinateLayout(prepared: ContigDimensionHolder): void {
    this.finestNativeBp = prepared.finestNativeBp;
    this.contigDescriptors = prepared.contigDescriptors;
    this.contig_count = prepared.contig_count;
    this.contigOrder = prepared.contigOrder;
    this.prefix_sum_bp = prepared.prefix_sum_bp;
    this.prefix_sum_bins = prepared.prefix_sum_bins;
    this.prefix_sum_px = prepared.prefix_sum_px;
    this.resolutions.splice(0, this.resolutions.length, ...prepared.resolutions);
    this.ensuredResolutions.clear();
    this.nativeResolutions.clear();
    for (const resolution of prepared.nativeResolutions) this.nativeResolutions.add(resolution);
  }

  private displayDescriptors(source: ContigDescriptor[]): ContigDescriptor[] {
    const finest = this.finestNativeBp;
    return source.map((descriptor) => {
      const bins = new Map(descriptor.contigLengthBins);
      const presence = new Map(descriptor.presenceAtResolution);
      const offsets = descriptor.contigBinOffsets
        ? new Map(descriptor.contigBinOffsets)
        : undefined;
      const hidden = this.isHiddenOnNativeAxis(descriptor, finest);
      if (hidden) for (const bp of bins.keys()) presence.set(bp, ContigHideType.AUTO_HIDDEN);
      if (this.sequenceCoordinates) {
        bins.set(1, hidden ? 0 : descriptor.contigLengthBp);
        presence.set(1, hidden ? ContigHideType.AUTO_HIDDEN : ContigHideType.AUTO_SHOWN);
        offsets?.set(1, 0);
      }
      return {
        ...descriptor,
        contigLengthBins: bins,
        presenceAtResolution: presence,
        contigBinOffsets: offsets,
      };
    });
  }

  private isHiddenOnNativeAxis(descriptor: ContigDescriptor, finest: number): boolean {
    const presence = descriptor.presenceAtResolution.get(finest);
    return (descriptor.contigLengthBins.get(finest) ?? 0) === 0
      || presence === ContigHideType.AUTO_HIDDEN || presence === ContigHideType.FORCED_HIDDEN
      || (presence === undefined && descriptor.contigLengthBp < finest);
  }

  public isHiddenContig(contigOrder: number): boolean {
    const descriptor = this.sourceDescriptors[contigOrder];
    return descriptor !== undefined && this.isHiddenOnNativeAxis(descriptor, this.finestNativeBp);
  }

  public getSequenceDisplayLength(): number {
    return this.getSequenceCoordinates().prefix_sum_px.get(1)?.at(-1) ?? 0;
  }

  public hasVisibleSequence(startBp: number, endBp: number): boolean {
    const display = this.getSequenceCoordinates();
    return display.getFractionalPxOfBp(endBp, 1) > display.getFractionalPxOfBp(startBp, 1);
  }

  /** Real assembly ranges covered by a compact letter-grid viewport. */
  public sequenceAssemblyRanges(start: number, end: number): { start: number; end: number }[] {
    const display = this.getSequenceCoordinates();
    const offsets = display.prefix_sum_px.get(1);
    const ranges: { start: number; end: number }[] = [];
    if (!offsets || end <= start || start >= (offsets.at(-1) ?? 0)) return ranges;
    for (let i = display.getContigOrderByPx(Math.max(0, start), 1); i < display.contig_count && offsets[i] < end; i++) {
      const first = Math.max(start, offsets[i]);
      const last = Math.min(end, offsets[i + 1]);
      if (last <= first) continue;
      const startBp = display.prefix_sum_bp[i] + first - offsets[i];
      const endBp = startBp + last - first;
      const previous = ranges.at(-1);
      if (previous?.end === startBp) previous.end = endBp;
      else ranges.push({ start: startBp, end: endBp });
    }
    return ranges;
  }

  /** Called after every wholesale replacement of the contig snapshot (edits, undo, restore). */
  public onChange(listener: () => void): () => void {
    this.changeListeners.add(listener);
    return () => this.changeListeners.delete(listener);
  }

  constructor(contigDescriptors: ContigDescriptor[] | undefined) {
    if (contigDescriptors) {
      this.updateContigData(contigDescriptors);
    }
  }

  public updateContigData(source: ContigDescriptor[]): void {
    this.sourceDescriptors = markRaw(source);
    this.finestNativeBp = Math.min(...Array.from(source[0]?.contigLengthBins.keys() ?? []).filter(bp => bp > 0));
    this.sequencePreview = undefined;
    this.nativeCoordinates = this.sequenceCoordinates
      ? new ContigDimensionHolder(source)
      : undefined;
    const contigDescriptors = this.displayDescriptors(source);
    this.ensuredResolutions.clear();
    this.nativeResolutions.clear();
    // Assembly responses replace this snapshot as a whole. Vue observes the
    // replacement; individual bin counts and prefix-sum cells are model data.
    this.contigDescriptors = markRaw(contigDescriptors);
    const idToOrd: number[] = [];
    for (let ord = 0; ord < contigDescriptors.length; ord += 1) {
      idToOrd[contigDescriptors[ord].contigId] = ord;
    }
    this.contigOrder = markRaw(idToOrd);

    this.resolutions.length = 0;
    if (contigDescriptors.length > 0) {
      for (const resolution of contigDescriptors[0].contigLengthBins.keys()) {
        this.resolutions.push(resolution);
        this.nativeResolutions.add(resolution);
      }
    }

    this.contig_count = this.contigDescriptors.length;
    this.updatePrefixSumBp();
    this.updatePrefixSumBins();
    this.updatePrefixSumPixels();
    this.notifyCoordinateChange();
  }

  private notifyCoordinateChange(): void {
    for (const listener of [...this.changeListeners]) {
      try {
        listener();
      } catch (error) {
        console.debug("Contig change listener failed", error);
      }
    }
  }

  public ensureResolution(resolution: number): void {
    if (!Number.isFinite(resolution) || resolution <= 0) {
      return;
    }
    if (this.ensuredResolutions.has(resolution)) {
      return;
    }
    let changed = false;
    if (!this.resolutions.includes(resolution)) {
      this.resolutions.push(resolution);
      this.resolutions.sort((a, b) => a - b);
      changed = true;
    }
    for (const descriptor of this.contigDescriptors) {
      if (!descriptor.contigLengthBins.has(resolution)) {
        changed = true;
        descriptor.contigLengthBins.set(
          resolution,
          descriptor.contigLengthBp > 0
            ? Math.ceil(descriptor.contigLengthBp / resolution)
            : 0
        );
      }
      if (!descriptor.presenceAtResolution.has(resolution)) {
        changed = true;
        descriptor.presenceAtResolution.set(
          resolution,
          this.inferPresenceAtResolution(descriptor, resolution)
        );
      }
    }
    if (changed) {
      this.updatePrefixSumBins();
      this.updatePrefixSumPixels();
    }
    this.ensuredResolutions.add(resolution);
  }

  private inferPresenceAtResolution(
    descriptor: ContigDescriptor,
    resolution: number
  ): ContigHideType {
    const lengthBins =
      descriptor.contigLengthBins.get(resolution) ??
      (descriptor.contigLengthBp > 0
        ? Math.ceil(descriptor.contigLengthBp / resolution)
        : 0);
    const native = this.sourceDescriptors[this.contigOrder[descriptor.contigId]];
    return (!native || !this.isHiddenOnNativeAxis(native, this.finestNativeBp))
      && lengthBins > 0 && descriptor.contigLengthBp >= resolution
      ? ContigHideType.AUTO_SHOWN
      : ContigHideType.AUTO_HIDDEN;
  }

  private resolvePresenceAtResolution(
    descriptor: ContigDescriptor,
    resolution: number
  ): ContigHideType {
    return (
      descriptor.presenceAtResolution.get(resolution) ??
      this.inferPresenceAtResolution(descriptor, resolution)
    );
  }

  public getPresenceAtResolution(
    contigOrder: number,
    resolution: number
  ): ContigHideType {
    const descriptor = this.contigDescriptors[contigOrder];
    if (!descriptor) {
      throw new Error(`Unknown contig order ${contigOrder}`);
    }
    return this.resolvePresenceAtResolution(descriptor, resolution);
  }

  private isHiddenAtResolution(
    descriptor: ContigDescriptor,
    resolution: number
  ): boolean {
    const hideType = this.resolvePresenceAtResolution(descriptor, resolution);
    return (
      hideType === ContigHideType.AUTO_HIDDEN ||
      hideType === ContigHideType.FORCED_HIDDEN
    );
  }

  private isShownPixelInterval(
    contigOrder: number,
    resolution: number
  ): boolean {
    const prefixSumPx = this.prefix_sum_px.get(resolution);
    const descriptor = this.contigDescriptors[contigOrder];
    return (
      !!prefixSumPx &&
      !!descriptor &&
      !this.isHiddenAtResolution(descriptor, resolution) &&
      prefixSumPx[contigOrder + 1] > prefixSumPx[contigOrder]
    );
  }

  prefix_sum_bp: number[] = markRaw([]);
  prefix_sum_bins: Map<number, number[]> = markRaw(new Map<number, number[]>());
  prefix_sum_px: Map<number, number[]> = markRaw(new Map<number, number[]>());

  protected updatePrefixSumBp(): void {
    const holder = toRaw(this);
    const descriptors = holder.contigDescriptors;
    const count = holder.contig_count;
    const prefixSum = markRaw(new Array<number>(count + 1));
    prefixSum[0] = 0;

    for (let i = 0; i < count; ++i) {
      prefixSum[i + 1] = prefixSum[i] + descriptors[i].contigLengthBp;
    }
    this.prefix_sum_bp = prefixSum;
  }

  protected updatePrefixSumBins(): void {
    const holder = toRaw(this);
    const descriptors = holder.contigDescriptors;
    const count = holder.contig_count;
    const resolutions = holder.resolutions;
    const prefixSumBins = markRaw(new Map<number, number[]>());

    if (!descriptors || count <= 0) {
      this.prefix_sum_bins = prefixSumBins;
      return;
    }

    for (const resolution of resolutions) {
      const prefixSum = new Array(count + 1);
      prefixSum[0] = 0;
      prefixSumBins.set(resolution, prefixSum);
    }

    for (let ctgOrder = 0; ctgOrder < count; ctgOrder += 1) {
      const descriptor = descriptors[ctgOrder];
      for (const resolution of resolutions) {
        const resolutionPrefixSum = prefixSumBins.get(resolution);
        const lengthBinsAtResolution =
          descriptor.contigLengthBins.get(resolution);
        if (!resolutionPrefixSum || lengthBinsAtResolution === undefined) {
          throw new Error(
            `Unknown resolution ${resolution} in updatePrefixSumBins`
          );
        }
        resolutionPrefixSum[ctgOrder + 1] =
          resolutionPrefixSum[ctgOrder] + lengthBinsAtResolution;
      }
    }

    this.prefix_sum_bins = prefixSumBins;
  }

  protected updatePrefixSumPixels(): void {
    const holder = toRaw(this);
    const descriptors = holder.contigDescriptors;
    const count = holder.contig_count;
    const resolutions = holder.resolutions;
    const prefixSumPx = markRaw(new Map<number, number[]>());

    if (!descriptors || count <= 0) {
      this.prefix_sum_px = prefixSumPx;
      return;
    }

    for (const resolution of resolutions) {
      const prefixSum = new Array(count + 1);
      prefixSum[0] = 0;
      prefixSumPx.set(resolution, prefixSum);
    }

    for (let ctgOrder = 0; ctgOrder < count; ctgOrder += 1) {
      const descriptor = descriptors[ctgOrder];
      for (const resolution of resolutions) {
        const resolutionPrefixSum = prefixSumPx.get(resolution);
        const hideTypeAtResolution = holder.resolvePresenceAtResolution(
          descriptor,
          resolution
        );
        if (!resolutionPrefixSum) {
          throw new Error(
            `Unknown resolution ${resolution} in updatePrefixSumPx`
          );
        }
        switch (hideTypeAtResolution) {
          case ContigHideType.AUTO_HIDDEN:
          case ContigHideType.FORCED_HIDDEN:
            resolutionPrefixSum[ctgOrder + 1] = resolutionPrefixSum[ctgOrder];
            break;
          case ContigHideType.AUTO_SHOWN:
          case ContigHideType.FORCED_SHOWN:
            {
              const lengthBinsAtResolution =
                descriptor.contigLengthBins.get(resolution);
              if (lengthBinsAtResolution === undefined) {
                throw new Error(
                  `Unknown resolution ${resolution} in updatePrefixSumPx`
                );
              }
              resolutionPrefixSum[ctgOrder + 1] =
                resolutionPrefixSum[ctgOrder] + lengthBinsAtResolution;
            }
            break;
          default:
            throw new Error(
              `Unrecognized contig hide type: ${hideTypeAtResolution}`
            );
        }
      }
    }

    this.prefix_sum_px = prefixSumPx;
  }

  protected clampBinCoordinateAtResolution(
    coordinate: number,
    resolution: number
  ): number {
    const resolution_prefix_sum = this.prefix_sum_bins.get(resolution);
    if (resolution_prefix_sum) {
      return CommonUtils.clamp(
        coordinate,
        0,
        resolution_prefix_sum[resolution_prefix_sum.length - 1] - 1
      );
    } else {
      throw new Error("Missing resolution: " + resolution);
    }
  }

  public clampBinCoordinatesAtResolution(
    coordinates: number[],
    resolution: number
  ) {
    return coordinates.map((coordinate) =>
      this.clampBinCoordinateAtResolution(coordinate, resolution)
    );
  }

  public clampPxCoordinateAtResolution(
    coordinate: number,
    resolution: number
  ): number {
    const resolution_prefix_sum = this.prefix_sum_px.get(resolution);
    if (resolution_prefix_sum) {
      const maxValue =
        resolution_prefix_sum[resolution_prefix_sum.length - 1] - 1;
      if (maxValue < 0) {
        return 0;
      }
      return CommonUtils.clamp(coordinate, 0, maxValue);
    } else {
      throw new Error("Missing resolution: " + resolution);
    }
  }

  public clampPxCoordinatesAtResolution(
    coordinates: number[],
    resolution: number
  ) {
    return coordinates.map((coordinate) =>
      this.clampPxCoordinateAtResolution(coordinate, resolution)
    );
  }

  public getContigOrderByBin(bin_id: number, resolution: number): number {
    const prefix_sum_bins = this.prefix_sum_bins.get(resolution);
    if (!prefix_sum_bins) {
      throw new Error("Unknown resolution for prefix_sum_bins: " + resolution);
    }
    const contig_ord_containing_bin = binarySearch(
      prefix_sum_bins,
      bin_id,
      (a, b) => a - b
    );
    return CommonUtils.clamp(
      contig_ord_containing_bin >= 0
        ? contig_ord_containing_bin
        : -2 - contig_ord_containing_bin,
      0,
      this.contig_count - 1
    );
  }

  // ord 0 1 2 3 4 5
  // ctg A B C D E F
  // len 0 2 0 0 2 3
  // sum 0 0 2 2 2 4 7
  //             ^
  // search(2)
  //       ^
  // search(0)
  //               ^
  // search(5)
  // Points to the last less than or equal ==> le-query
  //               ^
  // search(4)
  //             ^
  // search(3)

  public getContigOrderByPx(px: number, resolution: number): number {
    if (this.contig_count <= 0) {
      return 0;
    }
    const prefix_sum_px = this.prefix_sum_px.get(resolution);
    if (!prefix_sum_px) {
      throw new Error("Unknown resolution for prefix_sum_px: " + resolution);
    }
    const maxPx = prefix_sum_px[this.contig_count] - 1;
    if (maxPx < 0) {
      return 0;
    }
    const clampedPx = CommonUtils.clamp(Math.floor(px), 0, maxPx);
    const containsPx = (contigOrder: number) =>
      contigOrder >= 0 &&
      contigOrder < this.contig_count &&
      this.isShownPixelInterval(contigOrder, resolution) &&
      prefix_sum_px[contigOrder] <= clampedPx &&
      clampedPx < prefix_sum_px[contigOrder + 1];

    let contig_ord_containing_px = CommonUtils.clamp(
      bounds.le(prefix_sum_px, clampedPx),
      0,
      this.contig_count - 1
    );
    while (
      contig_ord_containing_px >= 0 &&
      !containsPx(contig_ord_containing_px)
    ) {
      contig_ord_containing_px -= 1;
    }
    if (contig_ord_containing_px >= 0) {
      return contig_ord_containing_px;
    }
    for (
      let contigOrder = 0;
      contigOrder < this.contig_count;
      contigOrder += 1
    ) {
      if (containsPx(contigOrder)) {
        return contigOrder;
      }
    }
    return 0;
  }

  /** Project the retained source-bin interval, clipping it to the fragment. */
  private fragmentBinStart(
    order: number,
    bin: number,
    resolution: number
  ): number | undefined {
    const d = this.contigDescriptors[order];
    if (!d.contigBinOffsets || !this.nativeResolutions.has(resolution))
      return undefined;
    const bins = d.contigLengthBins.get(resolution) ?? 0;
    if (!bins) return 0;
    const reversed = d.direction !== ContigDirection.FORWARD;
    const local = CommonUtils.clamp(Math.floor(bin), 0, bins - 1);
    const ordinal = reversed ? bins - 1 - local : local;
    const start =
      (d.contigBinOffsets.get(resolution) ?? 0) + ordinal * resolution;
    return CommonUtils.clamp(
      reversed
        ? d.contigLengthBp - Math.min(d.contigLengthBp, start + resolution)
        : start,
      0,
      d.contigLengthBp - 1
    );
  }

  private fragmentBinContaining(
    order: number,
    bp: number,
    resolution: number
  ): number | undefined {
    const d = this.contigDescriptors[order];
    if (!d.contigBinOffsets || !this.nativeResolutions.has(resolution))
      return undefined;
    const bins = d.contigLengthBins.get(resolution) ?? 0;
    if (!bins) return 0;
    const reversed = d.direction !== ContigDirection.FORWARD;
    const local = CommonUtils.clamp(Math.floor(bp), 0, d.contigLengthBp - 1);
    const source = reversed ? d.contigLengthBp - 1 - local : local;
    const ordinal = CommonUtils.clamp(
      Math.floor(
        (source - (d.contigBinOffsets.get(resolution) ?? 0)) / resolution
      ),
      0,
      bins - 1
    );
    return reversed ? bins - 1 - ordinal : ordinal;
  }

  protected getStartBpOfBin_internal(
    bin_id: number,
    resolution: number
  ): number {
    const contig_ord = this.getContigOrderByBin(bin_id, resolution);
    const contig_direction = this.contigDescriptors[contig_ord].direction;
    const contig_start_bp = this.prefix_sum_bp[contig_ord];
    const contig_start_bins = (this.prefix_sum_bins.get(resolution) ?? [])[
      contig_ord
    ];
    const in_contig_offset_bins = bin_id - contig_start_bins;
    const fragmentStart = this.fragmentBinStart(
      contig_ord,
      in_contig_offset_bins,
      resolution
    );
    if (fragmentStart !== undefined) return contig_start_bp + fragmentStart;
    if (contig_direction !== ContigDirection.FORWARD) {
      const contig_length_bp =
        this.contigDescriptors[contig_ord].contigLengthBp;
      const first_bin_length_in_bp =
        contig_length_bp % resolution || resolution;
      if (in_contig_offset_bins >= 1) {
        return (
          contig_start_bp +
          first_bin_length_in_bp +
          resolution * (in_contig_offset_bins - 1)
        );
      } else {
        return contig_start_bp;
      }
    } else {
      return contig_start_bp + resolution * in_contig_offset_bins;
    }
  }

  protected getStartBpOfPx_internal(px: number, resolution: number): number {
    const order = this.getContigOrderByPx(px, resolution);
    const startPx = this.prefix_sum_px.get(resolution)?.[order] ?? 0;
    return this.getStartBpOfContigPixel(order, px - startPx, resolution);
  }

  private getStartBpOfContigPixel(
    contig_ord: number,
    in_contig_offset_bins: number,
    resolution: number
  ): number {
    const contig_direction = this.contigDescriptors[contig_ord].direction;
    const contig_start_bp = this.prefix_sum_bp[contig_ord];
    const fragmentStart = this.fragmentBinStart(
      contig_ord,
      in_contig_offset_bins,
      resolution
    );
    if (fragmentStart !== undefined) return contig_start_bp + fragmentStart;
    if (contig_direction !== ContigDirection.FORWARD) {
      const contig_length_bp =
        this.contigDescriptors[contig_ord].contigLengthBp;
      const first_bin_length_in_bp =
        contig_length_bp % resolution || resolution;
      if (in_contig_offset_bins >= 1) {
        return (
          contig_start_bp +
          first_bin_length_in_bp +
          resolution * (in_contig_offset_bins - 1)
        );
      } else {
        return contig_start_bp;
      }
    } else {
      return contig_start_bp + resolution * in_contig_offset_bins;
    }
  }

  public getStartBpOfBin(bin_id: number, resolution: number): number {
    const start_bp = this.getStartBpOfBin_internal(bin_id, resolution);
    return CommonUtils.clamp(
      start_bp,
      0,
      this.prefix_sum_bp[this.contig_count] - 1
    );
  }

  public getStartBpOfPx(px: number, resolution: number): number {
    if (this.contig_count <= 0) {
      return 0;
    }
    const prefixSumPx = this.prefix_sum_px.get(resolution);
    const maxPx = prefixSumPx ? prefixSumPx[this.contig_count] - 1 : -1;
    if (maxPx < 0) {
      return 0;
    }
    const clampedPx: number = CommonUtils.clamp(px, 0, maxPx);
    const start_bp = this.getStartBpOfPx_internal(clampedPx, resolution);
    return CommonUtils.clamp(
      start_bp,
      0,
      this.prefix_sum_bp[this.contig_count] - 1
    );
  }

  public getContigIdByBin(bin_id: number, resolution: number): number {
    return this.contigDescriptors[this.getContigOrderByBin(bin_id, resolution)]
      .contigId;
  }

  public getContigIdByPx(px: number, resolution: number): number {
    return this.contigDescriptors[this.getContigOrderByPx(px, resolution)]
      .contigId;
  }

  protected getContigOrderByBp_internal(bp: number): number {
    const contig_ord_containing_bp = binarySearch(
      this.prefix_sum_bp,
      bp,
      (a, b) => a - b
    );
    return CommonUtils.clamp(
      contig_ord_containing_bp >= 0
        ? contig_ord_containing_bp
        : -2 - contig_ord_containing_bp,
      0,
      this.contig_count - 1
    );
  }

  public getContigIdByBp(bp: number): number {
    return this.contigDescriptors[this.getContigOrderByBp_internal(bp)]
      .contigId;
  }

  protected getBinContainingBp_internal(
    bp: number,
    resolution: number
  ): number {
    const contig_ord = this.getContigOrderByBp_internal(bp);

    const contig_start_bins = (this.prefix_sum_bins.get(resolution) ?? [])[
      contig_ord
    ];

    const contig_direction = this.contigDescriptors[contig_ord].direction;

    const contig_start_bp = this.prefix_sum_bp[contig_ord];
    const in_contig_offset_bp = bp - contig_start_bp;
    const fragmentBin = this.fragmentBinContaining(
      contig_ord,
      in_contig_offset_bp,
      resolution
    );
    if (fragmentBin !== undefined) return contig_start_bins + fragmentBin;
    if (contig_direction !== ContigDirection.FORWARD) {
      const contig_length_bp =
        this.contigDescriptors[contig_ord].contigLengthBp;
      const last_bin_length_bp = contig_length_bp % resolution || resolution;
      if (in_contig_offset_bp < last_bin_length_bp) {
        return contig_start_bins;
      }
      return (
        contig_start_bins +
        1 +
        Math.floor((in_contig_offset_bp - last_bin_length_bp) / resolution)
      );
    }
    const in_contig_offset_bins = Math.floor(in_contig_offset_bp / resolution);
    return contig_start_bins + in_contig_offset_bins;
  }

  public getBinContainingBp(bp: number, resolution: number): number {
    const bin_id = this.getBinContainingBp_internal(bp, resolution);
    return CommonUtils.clamp(
      bin_id,
      0,
      (this.prefix_sum_bins.get(resolution) ?? [])[this.contig_count] - 1
    );
  }

  protected getPxContainingBp_internal(
    bp: number,
    resolution: number,
    contig_ord = this.getContigOrderByBp_internal(bp)
  ): number {
    const contig_start_px = (this.prefix_sum_px.get(resolution) ?? [])[
      contig_ord
    ];

    const contig_hide_type = this.resolvePresenceAtResolution(
      this.contigDescriptors[contig_ord],
      resolution
    );

    switch (contig_hide_type) {
      case ContigHideType.AUTO_HIDDEN:
      case ContigHideType.FORCED_HIDDEN:
        return contig_start_px;
      default:
        break;
    }

    const contig_direction = this.contigDescriptors[contig_ord].direction;

    const contig_start_bp = this.prefix_sum_bp[contig_ord];
    const in_contig_offset_bp = bp - contig_start_bp;
    const fragmentBin = this.fragmentBinContaining(
      contig_ord,
      in_contig_offset_bp,
      resolution
    );
    if (fragmentBin !== undefined) return contig_start_px + fragmentBin;
    if (contig_direction !== ContigDirection.FORWARD) {
      const contig_length_bp =
        this.contigDescriptors[contig_ord].contigLengthBp;
      const last_bin_length_bp = contig_length_bp % resolution || resolution;
      if (in_contig_offset_bp < last_bin_length_bp) {
        return contig_start_px;
      }
      return (
        contig_start_px +
        1 +
        Math.floor((in_contig_offset_bp - last_bin_length_bp) / resolution)
      );
    }
    const in_contig_offset_bins = Math.floor(in_contig_offset_bp / resolution);
    return contig_start_px + in_contig_offset_bins;
  }

  public getPxContainingBp(bp: number, resolution: number): number {
    const px = this.getPxContainingBp_internal(bp, resolution);
    return CommonUtils.clamp(
      px,
      0,
      (this.prefix_sum_px.get(resolution) ?? [])[this.contig_count] - 1
    );
  }

  private getContigPixelBpBounds(
    order: number,
    localBin: number,
    resolution: number,
    pixelCount: number
  ): [number, number] {
    const start =
      localBin === 0
        ? this.prefix_sum_bp[order]
        : this.getStartBpOfContigPixel(order, localBin, resolution);
    const end =
      localBin + 1 === pixelCount
        ? this.prefix_sum_bp[order + 1]
        : this.getStartBpOfContigPixel(order, localBin + 1, resolution);
    return [start, end];
  }

  public getFractionalBpOfPx(
    px: number,
    resolution: number,
    edge: "start" | "end" = "start"
  ): number {
    const pixels = this.prefix_sum_px.get(resolution);
    const total = pixels?.[this.contig_count] ?? 0;
    // Map coordinates can incur rounding when divided by the pixel scale.
    const nearest = Math.round(px);
    if (Math.abs(px - nearest) <= 2 * Number.EPSILON * Math.max(1, Math.abs(px))) {
      px = nearest;
    }
    if (edge === "start" && px >= total)
      return this.prefix_sum_bp[this.contig_count] ?? 0;
    if (!pixels || total === 0 || (edge === "end" && px <= 0)) return 0;

    const position = Math.max(0, Math.min(px, total));
    // An exclusive end on a shared boundary belongs to the pixel on its left.
    const bin = edge === "end" ? Math.ceil(position) - 1 : Math.floor(position);
    const order = this.getContigOrderByPx(bin, resolution);
    const [start, end] = this.getContigPixelBpBounds(
      order,
      bin - pixels[order],
      resolution,
      pixels[order + 1] - pixels[order]
    );
    return start + (position - bin) * (end - start);
  }

  public getFractionalPxOfBp(bp: number, resolution: number): number {
    const pixels = this.prefix_sum_px.get(resolution);
    if (bp <= 0 || !pixels) return 0;
    if (bp >= this.prefix_sum_bp[this.contig_count])
      return pixels[this.contig_count];

    const order = this.getContigOrderByBp_internal(bp);
    const startPx = pixels[order];
    const pixelCount = pixels[order + 1] - startPx;
    if (bp === this.prefix_sum_bp[order] || pixelCount === 0) return startPx;

    const bin = this.getPxContainingBp_internal(bp, resolution, order);
    const [start, end] = this.getContigPixelBpBounds(
      order,
      bin - startPx,
      resolution,
      pixelCount
    );
    return bin + (bp - start) / Math.max(1, end - start);
  }

  public getContigNameByBp(bp: number): string {
    const contig_ord = this.getContigOrderByBp_internal(bp);
    return this.contigDescriptors[contig_ord].contigName;
  }

  public getContigNameByBin(bin_id: number, resolution: number): string {
    const contig_ord = this.getContigOrderByBin(bin_id, resolution);
    return this.contigDescriptors[contig_ord].contigName;
  }

  public getContigNameByPx(px: number, resolution: number): string {
    const contig_ord = this.getContigOrderByPx(px, resolution);
    return this.contigDescriptors[contig_ord].contigName;
  }

  public getContigLocusByBp(bp: number): {
    contigId: number;
    contigName: string;
    inContigBp: number;
    contigLengthBp: number;
  } {
    const contigOrd = this.getContigOrderByBp_internal(bp);
    const descriptor = this.contigDescriptors[contigOrd];
    const contigStartBp = this.prefix_sum_bp[contigOrd];
    return {
      contigId: descriptor.contigId,
      contigName: descriptor.contigName,
      inContigBp: CommonUtils.clamp(
        bp - contigStartBp,
        0,
        Math.max(0, descriptor.contigLengthBp - 1)
      ),
      contigLengthBp: descriptor.contigLengthBp,
    };
  }

  public getContigLocusByPx(
    px: number,
    resolution: number
  ): {
    contigId: number;
    contigName: string;
    inContigBp: number;
    contigLengthBp: number;
  } {
    return this.getContigLocusByBp(this.getStartBpOfPx(px, resolution));
  }

  public isBpVisibleAtResolution(bp: number, resolution: number): boolean {
    if (this.contig_count <= 0) {
      return false;
    }
    const contigOrd = this.getContigOrderByBp_internal(bp);
    const hideType = this.resolvePresenceAtResolution(
      this.contigDescriptors[contigOrd],
      resolution
    );
    return (
      hideType !== ContigHideType.AUTO_HIDDEN &&
      hideType !== ContigHideType.FORCED_HIDDEN
    );
  }

  public getContigIdByContigOrder(contig_order: number): number {
    if (0 <= contig_order && contig_order < this.contig_count) {
      return this.contigDescriptors[contig_order].contigId;
    } else {
      throw new Error(
        "Contig order is out of range [0, " + this.contig_count + ")"
      );
    }
  }

  public getContigOrderByContigId(contig_id: number): number {
    if (0 <= contig_id && contig_id < this.contig_count) {
      return this.contigIdToOrd[contig_id];
    } else {
      throw new Error(
        "Contig id is out of range [0, " + this.contig_count + ")"
      );
    }
  }

  public pixelToBin(px: number, resolution: number): number {
    const px_start_bp = this.getStartBpOfPx(px, resolution);
    return this.getBinContainingBp(px_start_bp, resolution);
  }

  public pixelsToBins(pixels: number[], resolution: number): number[] {
    return pixels.map((px) => this.pixelToBin(px, resolution));
  }

  public binToPixel(bin_id: number, resolution: number): number {
    const bin_start_bp = this.getStartBpOfBin(bin_id, resolution);
    return this.getPxContainingBp(bin_start_bp, resolution);
  }

  public binsToPixels(bin_ids: number[], resolution: number): number[] {
    return bin_ids.map((bin_id) => this.binToPixel(bin_id, resolution));
  }

  public getSourceLocusByBp(bp: number): {
    sourceContig: string;
    sourceBp: number;
  } {
    const contigOrd = this.getContigOrderByBp_internal(bp);
    const descriptor = this.contigDescriptors[contigOrd];
    const contigStartBp = this.prefix_sum_bp[contigOrd];
    const inContigOffset = CommonUtils.clamp(
      bp - contigStartBp,
      0,
      Math.max(0, descriptor.contigLengthBp - 1)
    );
    if (descriptor.direction === ContigDirection.FORWARD) {
      return {
        sourceContig: descriptor.contigSourceName,
        sourceBp: descriptor.contigOffsetInSource + inContigOffset,
      };
    }
    return {
      sourceContig: descriptor.contigSourceName,
      sourceBp:
        descriptor.contigOffsetInSource +
        (descriptor.contigLengthBp - 1 - inContigOffset),
    };
  }

  public projectSourceIntervalToAssembly(
    sourceContig: string,
    sourceStartBp: number,
    sourceEndBp: number
  ): Array<{ startBp: number; endBp: number }> {
    const start = Math.min(sourceStartBp, sourceEndBp);
    const end = Math.max(sourceStartBp, sourceEndBp);
    if (end <= start) {
      return [];
    }
    const result: Array<{ startBp: number; endBp: number }> = [];
    for (let i = 0; i < this.contigDescriptors.length; i++) {
      const descriptor = this.contigDescriptors[i];
      if (descriptor.contigSourceName !== sourceContig) {
        continue;
      }
      const contigSourceStart = descriptor.contigOffsetInSource;
      const contigSourceEnd = contigSourceStart + descriptor.contigLengthBp;
      const overlapStart = Math.max(start, contigSourceStart);
      const overlapEnd = Math.min(end, contigSourceEnd);
      if (overlapEnd <= overlapStart) {
        continue;
      }
      const assemblyContigStart = this.prefix_sum_bp[i];
      const localStart = overlapStart - contigSourceStart;
      const localEnd = overlapEnd - contigSourceStart;
      if (descriptor.direction === ContigDirection.FORWARD) {
        result.push({
          startBp: assemblyContigStart + localStart,
          endBp: assemblyContigStart + localEnd,
        });
      } else {
        const len = descriptor.contigLengthBp;
        result.push({
          startBp: assemblyContigStart + (len - localEnd),
          endBp: assemblyContigStart + (len - localStart),
        });
      }
    }
    result.sort((a, b) => a.startBp - b.startBp);
    return result;
  }
}
