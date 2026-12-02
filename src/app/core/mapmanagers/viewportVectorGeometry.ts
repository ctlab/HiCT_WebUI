import type Map from "ol/Map";
import type { FrameState } from "ol/Map";
import type { Coordinate } from "ol/coordinate";
import { containsCoordinate, containsExtent, intersects } from "ol/extent";
import type { Extent } from "ol/extent";
import {
  Circle, Geometry, GeometryCollection, LineString, MultiLineString, MultiPoint,
  MultiPolygon, Point, Polygon,
} from "ol/geom";
import { fromCircle } from "ol/geom/Polygon";
import VectorLayer from "ol/layer/Vector";
import VectorImageLayer from "ol/layer/VectorImage";
import type CanvasVectorLayerRenderer from "ol/renderer/canvas/VectorLayer";
import type VectorSource from "ol/source/Vector";
import Style from "ol/style/Style";

export function paddedViewport(extent: Extent): Extent {
  const [left, bottom, right, top] = extent;
  const width = right - left, height = top - bottom;
  return [left - width, bottom - height, right + width, top + height];
}

/** Clip a segment and retain its starting distance along the original edge. */
export function clipSegment(a: Coordinate, b: Coordinate, box: Extent) {
  const dx = b[0] - a[0], dy = b[1] - a[1];
  let from = 0, to = 1;
  for (const [origin, step, min, max] of [
    [a[0], dx, box[0], box[2]], [a[1], dy, box[1], box[3]],
  ]) {
    if (step === 0) {
      if (origin < min || origin > max) return;
      continue;
    }
    const near = (min - origin) / step, far = (max - origin) / step;
    from = Math.max(from, Math.min(near, far));
    to = Math.min(to, Math.max(near, far));
    if (from >= to) return;
  }
  return {
    start: [a[0] + from * dx, a[1] + from * dy],
    end: [a[0] + to * dx, a[1] + to * dy],
    skipped: from * Math.hypot(dx, dy),
  };
}

function clipRing(points: Coordinate[], box: Extent): Coordinate[] {
  let clipped = points.slice(0, -1);
  for (const [axis, bound, direction] of [[0, box[0], 1], [0, box[2], -1], [1, box[1], 1], [1, box[3], -1]]) {
    const input = clipped;
    clipped = [];
    let previous = input.at(-1);
    if (!previous) break;
    for (const point of input) {
      const inside = (point[axis] - bound) * direction >= 0;
      if (inside !== ((previous[axis] - bound) * direction >= 0)) {
        const ratio = (bound - previous[axis]) / (point[axis] - previous[axis]);
        clipped.push([previous[0] + ratio * (point[0] - previous[0]), previous[1] + ratio * (point[1] - previous[1])]);
      }
      if (inside) clipped.push(point);
      previous = point;
    }
  }
  return clipped.length >= 3 ? [...clipped, clipped[0]] : [];
}

function paths(geometry: Geometry): Coordinate[][] {
  if (geometry instanceof LineString) return [geometry.getCoordinates()];
  if (geometry instanceof MultiLineString || geometry instanceof Polygon) return geometry.getCoordinates();
  if (geometry instanceof MultiPolygon) return geometry.getCoordinates().flat();
  return [];
}

function boundedStyles(style: Style, geometry: Geometry, box: Extent, resolution: number): Style[] {
  if (!intersects(geometry.getExtent(), box)) return [];
  if (containsExtent(box, geometry.getExtent())) return [style];
  if (geometry instanceof GeometryCollection) {
    return geometry.getGeometriesArray().flatMap(part => {
      const copy = style.clone();
      copy.setGeometry(part);
      return boundedStyles(copy, part, box, resolution);
    });
  }
  if (geometry instanceof Circle) geometry = fromCircle(geometry, 64);
  if (geometry instanceof MultiPoint) {
    const copy = style.clone();
    copy.setGeometry(new MultiPoint(geometry.getCoordinates().filter(p => containsCoordinate(box, p))));
    return [copy];
  }
  const result: Style[] = [];
  if (style.getFill() && (geometry instanceof Polygon || geometry instanceof MultiPolygon)) {
    const polygons = geometry instanceof Polygon ? [geometry.getCoordinates()] : geometry.getCoordinates();
    const rings = polygons.flatMap(([outer, ...holes]) => {
      const boundary = clipRing(outer, box);
      return boundary.length ? [[boundary, ...holes.map(hole => clipRing(hole, box)).filter(hole => hole.length)]] : [];
    });
    if (rings.length) {
      result.push(new Style({
        geometry: new MultiPolygon(rings), fill: style.getFill()!.clone(), zIndex: style.getZIndex(),
      }));
    }
  }
  const stroke = style.getStroke();
  if (stroke) {
    const dash = stroke.getLineDash();
    const period = dash?.reduce((length, value) => length + value, 0) ?? 0;
    for (const line of paths(geometry)) {
      let walked = 0;
      let current: Coordinate[] = [];
      let start = 0;
      const finish = () => {
        if (current.length < 2) return;
        const clippedStroke = stroke.clone();
        if (period) clippedStroke.setLineDashOffset(((stroke.getLineDashOffset() ?? 0) + start / resolution) % period);
        result.push(new Style({ geometry: new LineString(current), stroke: clippedStroke, zIndex: style.getZIndex() }));
        current = [];
      };
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1], b = line[i];
        const segment = clipSegment(a, b, box);
        if (!segment || segment.skipped > 0) finish();
        if (segment) {
          if (!current.length) {
            start = walked + segment.skipped;
            current = [segment.start];
          }
          current.push(segment.end);
          if (!containsCoordinate(box, b)) finish();
        }
        walked += Math.hypot(b[0] - a[0], b[1] - a[1]);
      }
      finish();
    }
  }
  if (style.getText() && geometry instanceof Polygon) {
    const anchor = geometry.getInteriorPoint().getCoordinates();
    if (containsCoordinate(box, anchor)) {
      const label = style.clone();
      label.setGeometry(new Point(anchor));
      label.setFill(null);
      label.setStroke(null);
      result.push(label);
    }
  }
  return result;
}

type GeometrySample = { extent: Extent; dashSegments: number };
type LayerSamples = { entries: GeometrySample[] };
type BoundedLayer = VectorLayer<VectorSource> | VectorImageLayer<VectorSource>;
const samples = new WeakMap<BoundedLayer, LayerSamples>();

/** Bound the geometry passed to OpenLayers' canvas builder without changing source features or their IDs. */
export function clipVectorLayer(layer: BoundedLayer): void {
  if (samples.has(layer)) return;
  const record = { entries: [] } as LayerSamples;
  samples.set(layer, record);
  const renderer = layer instanceof VectorLayer ? layer.getRenderer()
    : (layer.getRenderer() as unknown as { vectorRenderer_: CanvasVectorLayerRenderer } | null)?.vectorRenderer_;
  if (!renderer) return;
  const prepareFrame = renderer.prepareFrame.bind(renderer);
  const renderFeature = renderer.renderFeature.bind(renderer);
  const measure = Boolean((window as Window & { __HICT_BENCHMARK_ENABLED__?: boolean }).__HICT_BENCHMARK_ENABLED__);
  let viewport: Extent | undefined, resolution = 1, size: number[] = [];
  let rendered: GeometrySample[] = [];
  renderer.prepareFrame = frame => {
    if (size.length && (size[0] !== frame.size[0] || size[1] !== frame.size[1])) layer.changed();
    size = [...frame.size];
    viewport = frame.extent ? paddedViewport(frame.extent) : undefined;
    resolution = frame.viewState.resolution;
    rendered = [];
    const ready = prepareFrame(frame);
    if (measure && (renderer.replayGroupChanged || !ready)) record.entries = rendered;
    return ready;
  };
  renderer.renderFeature = (feature, tolerance, styles, builder, transform, declutter, index) => {
    if (!viewport) return renderFeature(feature, tolerance, styles, builder, transform, declutter, index);
    const bounded = (Array.isArray(styles) ? styles : [styles]).flatMap(style => {
      const geometry = style.getGeometryFunction()(feature);
      return geometry instanceof Geometry ? boundedStyles(style, geometry, viewport!, resolution) : [style];
    });
    if (measure) for (const style of bounded) {
      const geometry = style.getGeometryFunction()(feature);
      if (!(geometry instanceof Geometry)) continue;
      const dash = style.getStroke()?.getLineDash();
      const period = dash?.reduce((length, value) => length + value, 0) ?? 0;
      const dashSegments = period ? paths(geometry).reduce((sum, line) => {
        const length = line.slice(1).reduce((total, b, i) => total + Math.hypot(b[0] - line[i][0], b[1] - line[i][1]), 0);
        return sum + Math.ceil(length / (resolution * period)) * Math.ceil(dash!.length / 2);
      }, 0) : 0;
      rendered.push({ extent: geometry.getExtent().slice(), dashSegments });
    }
    return bounded.length ? renderFeature(feature, tolerance, bounded, builder, transform, declutter, index) : false;
  };
}

/** Only called through the benchmark hook. Includes interaction-owned vector layers. */
export function renderedVectorGeometry(map: Map) {
  const frame = (map as unknown as { frameState_?: FrameState }).frameState_;
  const size = map.getSize();
  if (!size) return [];
  return frame?.layerStatesArray.flatMap(({ layer, visible }) => {
    if (!visible || !(layer instanceof VectorLayer || layer instanceof VectorImageLayer)) return [];
    return (samples.get(layer)?.entries ?? []).map(({ extent, dashSegments }) => {
      const [x1, y1] = map.getPixelFromCoordinate([extent[0], extent[1]]);
      const [x2, y2] = map.getPixelFromCoordinate([extent[2], extent[3]]);
      return { role: layer.get("geometryRole"), width: Math.abs(x1 - x2), height: Math.abs(y1 - y2),
        viewport: size, dashSegments };
    });
  }) ?? [];
}
