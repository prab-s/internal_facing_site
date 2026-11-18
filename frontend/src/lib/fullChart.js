import { CHART_STYLE, RPM_BAND_FALLBACK_COLORS } from './chartStyle.js';
export { RPM_BAND_FALLBACK_COLORS } from './chartStyle.js';

export const FULL_CHART_LINE_DEFINITIONS = [
  {
    key: 'permissible_use',
    label: 'Permissible Use',
    colorKey: 'neutralLine',
    tooltipLabel: 'Permissible use',
    lineWidth: 3
  },
  {
    key: 'efficiency_centre',
    label: 'Efficiency Centre',
    colorKey: 'efficiency',
    tooltipLabel: 'Efficiency centre',
    lineWidth: 3
  },
  {
    key: 'efficiency_lower_end',
    label: 'Efficiency Lower End',
    colorKey: 'permissible',
    tooltipLabel: 'Efficiency lower end',
    lineWidth: 3
  },
  {
    key: 'efficiency_higher_end',
    label: 'Efficiency Higher End',
    colorKey: 'permissible',
    tooltipLabel: 'Efficiency higher end',
    lineWidth: 3
  },
];
// The `colorKey` values above map to `chartTheme.<key>` in `chartTheme.js` (`neutralLine`, `efficiency`, `permissible`).
export const OVERLAY_LINE_DECORATION = {
  outline: {
    color: '#000000',
    width: 3,
    opacity: 0.5
  },
  glow: {
    color: '#000000',
    width: 6,
    opacity: 0.14
  }
};

const FLOW_EPSILON = 1e-6;
export const AXIS_NAME_FONT_SIZE = CHART_STYLE.axisNameFontSize;
export const AXIS_NAME_FONT_WEIGHT = CHART_STYLE.axisNameFontWeight;
export const AXIS_LABEL_FONT_SIZE = CHART_STYLE.axisLabelFontSize;
export const AXIS_LABEL_FONT_WEIGHT = CHART_STYLE.axisLabelFontWeight;
const DEFAULT_GRAPH_CONFIG = {
  graph_kind: 'fan_map',
  supports_graph_overlays: true,
  supports_band_graph_style: true,
  graph_line_value_label: 'RPM',
  graph_line_value_unit: 'RPM',
  graph_x_axis_label: 'Airflow',
  graph_x_axis_unit: 'L/s',
  graph_y_axis_label: 'Pressure',
  graph_y_axis_unit: 'Pa'
};

const SERIES_GRAPH_LABEL_TUNING = {
  startDistanceFraction: 0.18,
  startDistanceMinimum: 40,
  startDistanceMaximum: 120,
  highLineNormalOffset: 0,
  lowLineNormalOffset: 0,
  highLineVerticalNudge: 0,
  lowLineVerticalNudge: 0
};

const SERIES_GRAPH_LABEL_FONT_SIZE = 16;
const SERIES_GRAPH_LABEL_Y_OFFSET = 1;
const SERIES_GRAPH_POINT_SIZE = 3;

// Central place for label-position tuning. If you need to move any text label,
// change the values here instead of hunting through the render code.
export const FULL_CHART_LABEL_LAYOUT = {
  seriesGraphLine: {
    textOffsetX: 41,
    textOffsetY: 25,
    leaderTailOffsetY: 10
  },
  productGraphLine: {
    textOffsetX: 80,
    textOffsetY: 30
  },
  permissibleUse: {
    rightOffsetPixels: 70,
    verticalOffsetPixels: -15
  }
};

// ---------------------------------------------------------------------------
// General helpers
// ---------------------------------------------------------------------------

function clamp(value, minimum, maximum) {
  return Math.max(minimum, Math.min(maximum, value));
}

function formatNumericValue(value) {
  const numeric = Number(value);
  if (Number.isNaN(numeric)) return value;
  return Number.isInteger(numeric) ? String(numeric) : numeric.toFixed(2).replace(/\.?0+$/, '');
}

function formatTooltipCoordinateValue(value) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return '';
  return String(Math.round(numeric));
}

const AXIS_TICK_COMPARISON_DECIMALS = 3;
const AXIS_TICK_COMPARISON_TOLERANCE = 10 ** -AXIS_TICK_COMPARISON_DECIMALS;

function roundForAxisComparison(value, decimals = AXIS_TICK_COMPARISON_DECIMALS) {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return numeric;
  const factor = 10 ** decimals;
  return Math.round(numeric * factor) / factor;
}

function getNiceAxisTickInterval(axisMax, targetTickCount = 5) {
  const numericMax = Number(axisMax);
  if (!Number.isFinite(numericMax) || numericMax <= 0) return null;

  const rawInterval = numericMax / targetTickCount;
  if (!Number.isFinite(rawInterval) || rawInterval <= 0) return null;

  const exponent = Math.floor(Math.log10(rawInterval));
  const magnitude = 10 ** exponent;
  const normalized = rawInterval / magnitude;

  let niceNormalized;
  if (normalized <= 1) niceNormalized = 1;
  else if (normalized <= 2) niceNormalized = 2;
  else if (normalized <= 5) niceNormalized = 5;
  else niceNormalized = 10;

  return niceNormalized * magnitude;
}

function buildAxisLabelFormatter(axisMax, axisInterval) {
  const roundedAxisMax = roundForAxisComparison(axisMax);
  const roundedAxisInterval = roundForAxisComparison(axisInterval);

  return (value) => {
    const roundedValue = roundForAxisComparison(value);
    if (!Number.isFinite(roundedValue)) return '';

    const isBoundaryMax =
      Number.isFinite(roundedAxisMax) &&
      Math.abs(roundedValue - roundedAxisMax) <= AXIS_TICK_COMPARISON_TOLERANCE;

    if (isBoundaryMax && Number.isFinite(roundedAxisInterval) && roundedAxisInterval > 0) {
      const remainder = Math.abs(roundedValue % roundedAxisInterval);
      const isAlignedToInterval =
        remainder <= AXIS_TICK_COMPARISON_TOLERANCE ||
        Math.abs(remainder - roundedAxisInterval) <= AXIS_TICK_COMPARISON_TOLERANCE;

      if (!isAlignedToInterval) return '';
    }

    return formatNumericValue(roundedValue);
  };
}

function normalizeOptionalColor(value) {
  const normalized = String(value ?? '').trim();
  return normalized || null;
}

function hexToRgb(color) {
  const normalized = normalizeOptionalColor(color);
  if (!normalized || !normalized.startsWith('#')) return null;
  const hex = normalized.slice(1);
  if (hex.length !== 3 && hex.length !== 6) return null;
  const expanded = hex.length === 3 ? hex.split('').map((char) => char + char).join('') : hex;
  const numeric = Number.parseInt(expanded, 16);
  if (Number.isNaN(numeric)) return null;
  return {
    r: (numeric >> 16) & 255,
    g: (numeric >> 8) & 255,
    b: numeric & 255
  };
}

function rgbToHex({ r, g, b }) {
  const toHex = (value) => clamp(Math.round(value), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function invertHexColor(color) {
  const rgb = hexToRgb(color);
  if (!rgb) return color;
  return rgbToHex({
    r: 255 - rgb.r,
    g: 255 - rgb.g,
    b: 255 - rgb.b
  });
}

function getOppositeGlowColor(color) {
  const normalizedColor = normalizeOptionalColor(color);
  return normalizedColor ? invertHexColor(normalizedColor) : null;
}

function toRgbaColor(color, alpha = 1) {
  const normalizedColor = normalizeOptionalColor(color);
  if (!normalizedColor) return null;

  const rgb = hexToRgb(normalizedColor);
  if (!rgb) return normalizedColor;

  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${clamp(alpha, 0, 1)})`;
}

function isDarkColor(color) {
  const rgb = hexToRgb(color);
  if (!rgb) return false;
  const luminance = (0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b) / 255;
  return luminance < 0.5;
}

function normalizeOpacity(value, fallback = CHART_STYLE.rpmBandFadedOpacity) {
  const numeric = Number(value);
  if (Number.isNaN(numeric)) return fallback;
  return clamp(numeric, 0, 1);
}

function formatAxisLabel(label, unit) {
  return unit ? `${label} (${unit})` : label;
}

function resolveGraphConfig(graphConfig = null) {
  return {
    ...DEFAULT_GRAPH_CONFIG,
    ...(graphConfig ?? {})
  };
}

function formatGraphLineValue(value, graphConfig, line = null) {
  const explicitLabel = String(line?.display_label ?? '').trim();
  if (explicitLabel) return explicitLabel;
  const numericText = formatNumericValue(value);
  const unit = String(graphConfig?.graph_line_value_unit ?? '').trim();
  return unit ? `${numericText} ${unit}` : numericText;
}

function resolveBandColor(line, index = 0) {
  return normalizeOptionalColor(line?.band_color) ?? RPM_BAND_FALLBACK_COLORS[index % RPM_BAND_FALLBACK_COLORS.length];
}

function normalizeFlowValues(values) {
  return [...values]
    .filter((value) => value != null && !Number.isNaN(value))
    .sort((a, b) => a - b)
    .filter((value, index, array) => index === 0 || Math.abs(value - array[index - 1]) > FLOW_EPSILON);
}

// Returns the y-value on a polyline at a specific x position.
// This is used heavily for clipping and band construction.
function interpolateYAtX(lineData, x) {
  if (!lineData.length) return null;
  if (x < lineData[0][0] || x > lineData[lineData.length - 1][0]) return null;

  let low = 0, high = lineData.length - 1;
  while (low < high) {
    const mid = (low + high) >>> 1;
    if (lineData[mid][0] < x) low = mid + 1;
    else high = mid;
  }
  if (lineData[low][0] === x || low === 0) return lineData[low][1];
  const [x0, y0] = lineData[low - 1], [x1, y1] = lineData[low];
  return y0 + (y1 - y0) * (x - x0) / (x1 - x0);
}

function findSegmentAroundX(lineData, x) {
  if (lineData.length < 2) return null;

  for (let index = 0; index < lineData.length - 1; index += 1) {
    const left = lineData[index];
    const right = lineData[index + 1];
    if (x >= left[0] && x <= right[0]) {
      return [left, right];
    }
  }

  if (x < lineData[0][0]) return [lineData[0], lineData[1]];
  return [lineData[lineData.length - 2], lineData[lineData.length - 1]];
}

function findNearestPointOnPolyline(lineData, targetPoint) {
  if (!lineData.length) return null;
  if (lineData.length === 1) return lineData[0];

  let nearestPoint = lineData[0];
  let nearestDistanceSquared = Number.POSITIVE_INFINITY;

  for (let index = 0; index < lineData.length - 1; index += 1) {
    const [x1, y1] = lineData[index];
    const [x2, y2] = lineData[index + 1];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const segmentLengthSquared = dx * dx + dy * dy;
    const projection = segmentLengthSquared > 0
      ? ((targetPoint[0] - x1) * dx + (targetPoint[1] - y1) * dy) / segmentLengthSquared
      : 0;
    const t = clamp(projection, 0, 1);
    const candidate = [x1 + dx * t, y1 + dy * t];
    const candidateDistanceSquared =
      (candidate[0] - targetPoint[0]) ** 2 + (candidate[1] - targetPoint[1]) ** 2;

    if (candidateDistanceSquared < nearestDistanceSquared) {
      nearestDistanceSquared = candidateDistanceSquared;
      nearestPoint = candidate;
    }
  }

  return nearestPoint;
}

function samplePointAlongPolyline(lineData, fraction) {
  if (!lineData.length) return null;
  if (lineData.length === 1) return lineData[0];

  const clampedFraction = clamp(Number(fraction) || 0, 0, 1);
  let totalLength = 0;
  const segmentLengths = [];

  for (let index = 0; index < lineData.length - 1; index += 1) {
    const [x1, y1] = lineData[index];
    const [x2, y2] = lineData[index + 1];
    const length = Math.hypot(x2 - x1, y2 - y1);
    segmentLengths.push(length);
    totalLength += length;
  }

  if (totalLength <= 0) return lineData[0];

  const targetDistance = totalLength * clampedFraction;
  let accumulated = 0;

  for (let index = 0; index < segmentLengths.length; index += 1) {
    const segmentLength = segmentLengths[index];
    if (segmentLength <= 0) continue;

    const nextAccumulated = accumulated + segmentLength;
    if (targetDistance <= nextAccumulated || index === segmentLengths.length - 1) {
      const segmentFraction = clamp((targetDistance - accumulated) / segmentLength, 0, 1);
      const [x1, y1] = lineData[index];
      const [x2, y2] = lineData[index + 1];
      return [x1 + (x2 - x1) * segmentFraction, y1 + (y2 - y1) * segmentFraction];
    }

    accumulated = nextAccumulated;
  }

  return lineData[lineData.length - 1];
}

const TEXT_MEASUREMENT_CANVAS =
  typeof document !== 'undefined' ? document.createElement('canvas') : null;
const TEXT_MEASUREMENT_CONTEXT = TEXT_MEASUREMENT_CANVAS?.getContext('2d') ?? null;
const TEXT_WIDTH_CACHE = new Map();

function measureTextWidth(text, fontSize, fontFamily) {
  const safeText = String(text ?? '');
  const safeFontSize = Number.isFinite(Number(fontSize)) && Number(fontSize) > 0 ? Number(fontSize) : 12;
  const safeFontFamily = fontFamily ?? 'sans-serif';
  const cacheKey = `${safeFontSize}::${safeFontFamily}::${safeText}`;
  if (TEXT_WIDTH_CACHE.has(cacheKey)) {
    return TEXT_WIDTH_CACHE.get(cacheKey);
  }

  if (TEXT_MEASUREMENT_CONTEXT) {
    TEXT_MEASUREMENT_CONTEXT.font = `${safeFontSize}px ${safeFontFamily}`;
    const measuredWidth = TEXT_MEASUREMENT_CONTEXT.measureText(safeText).width;
    TEXT_WIDTH_CACHE.set(cacheKey, measuredWidth);
    return measuredWidth;
  }

  const fallbackWidth = safeText.length * safeFontSize * 0.58;
  TEXT_WIDTH_CACHE.set(cacheKey, fallbackWidth);
  return fallbackWidth;
}

function buildRectSamplePoints(left, top, right, bottom) {
  const centerX = (left + right) / 2;
  const centerY = (top + bottom) / 2;
  return [
    [left, top],
    [centerX, top],
    [right, top],
    [left, centerY],
    [centerX, centerY],
    [right, centerY],
    [left, bottom],
    [centerX, bottom],
    [right, bottom]
  ];
}

function buildRotatedRectSamplePoints(centerX, centerY, width, height, rotationRadians) {
  const halfWidth = width / 2;
  const halfHeight = height / 2;
  const angle = Number.isFinite(Number(rotationRadians)) ? Number(rotationRadians) : 0;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const rotatePoint = (dx, dy) => [
    centerX + dx * cos - dy * sin,
    centerY + dx * sin + dy * cos
  ];

  return [
    rotatePoint(-halfWidth, -halfHeight),
    rotatePoint(0, -halfHeight),
    rotatePoint(halfWidth, -halfHeight),
    rotatePoint(-halfWidth, 0),
    rotatePoint(0, 0),
    rotatePoint(halfWidth, 0),
    rotatePoint(-halfWidth, halfHeight),
    rotatePoint(0, halfHeight),
    rotatePoint(halfWidth, halfHeight)
  ];
}

function getBoundsFromPoints(points) {
  if (!points.length) return null;
  let left = Number.POSITIVE_INFINITY;
  let top = Number.POSITIVE_INFINITY;
  let right = Number.NEGATIVE_INFINITY;
  let bottom = Number.NEGATIVE_INFINITY;

  for (const point of points) {
    if (!Array.isArray(point) || point.length < 2) continue;
    const [x, y] = point;
    if (x < left) left = x;
    if (x > right) right = x;
    if (y < top) top = y;
    if (y > bottom) bottom = y;
  }

  if (!Number.isFinite(left) || !Number.isFinite(top) || !Number.isFinite(right) || !Number.isFinite(bottom)) {
    return null;
  }

  return { left, top, right, bottom };
}

function getPolylineLabelRotation(lineData, fraction) {
  if (!lineData.length) return 0;
  const safeFraction = clamp(Number(fraction) || 0, 0, 1);
  const delta = 0.015;
  const previousPoint = samplePointAlongPolyline(lineData, clamp(safeFraction - delta, 0, 1)) ?? lineData[0];
  const nextPoint = samplePointAlongPolyline(lineData, clamp(safeFraction + delta, 0, 1)) ?? lineData[lineData.length - 1];
  const angle = Math.atan2(nextPoint[1] - previousPoint[1], nextPoint[0] - previousPoint[0]);
  if (!Number.isFinite(angle)) return 0;
  if (angle > Math.PI / 2) return angle - Math.PI;
  if (angle < -Math.PI / 2) return angle + Math.PI;
  return angle;
}

function getPolylineFractionForPoint(lineData, point) {
  if (!lineData.length) return 0;
  if (lineData.length === 1) return 0;
  if (!Array.isArray(point) || point.length < 2) return 0;

  let totalLength = 0;
  const projectedLengths = [];

  for (let index = 0; index < lineData.length - 1; index += 1) {
    const [x1, y1] = lineData[index];
    const [x2, y2] = lineData[index + 1];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const length = Math.hypot(dx, dy);
    totalLength += length;

    const segmentLengthSquared = dx * dx + dy * dy;
    const projection = segmentLengthSquared > 0
      ? ((point[0] - x1) * dx + (point[1] - y1) * dy) / segmentLengthSquared
      : 0;
    const clampedProjection = clamp(projection, 0, 1);
    projectedLengths.push({
      segmentIndex: index,
      projectedLength: totalLength - length + length * clampedProjection,
      distance: Math.hypot((x1 + dx * clampedProjection) - point[0], (y1 + dy * clampedProjection) - point[1])
    });
  }

  if (totalLength <= 0 || !projectedLengths.length) return 0;
  const nearestProjection = projectedLengths.reduce(
    (best, current) => (current.distance < best.distance ? current : best),
    projectedLengths[0]
  );
  return clamp(nearestProjection.projectedLength / totalLength, 0, 1);
}

function getPolylineFractionsForPoints(lineData, points) {
  if (!Array.isArray(points) || !points.length) return [];
  return points
    .map((point) => getPolylineFractionForPoint(lineData, point))
    .filter((fraction) => Number.isFinite(fraction))
    .sort((a, b) => a - b)
    .filter((fraction, index, array) => index === 0 || Math.abs(fraction - array[index - 1]) > 1e-4);
}

function findSegmentIntersectionPoint(p1, p2, p3, p4) {
  const x1 = p1[0];
  const y1 = p1[1];
  const x2 = p2[0];
  const y2 = p2[1];
  const x3 = p3[0];
  const y3 = p3[1];
  const x4 = p4[0];
  const y4 = p4[1];
  const denominator = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4);
  if (Math.abs(denominator) < FLOW_EPSILON) return null;

  const pre = x1 * y2 - y1 * x2;
  const post = x3 * y4 - y3 * x4;
  const x = (pre * (x3 - x4) - (x1 - x2) * post) / denominator;
  const y = (pre * (y3 - y4) - (y1 - y2) * post) / denominator;

  const withinSegment = (value, start, end) =>
    value >= Math.min(start, end) - FLOW_EPSILON &&
    value <= Math.max(start, end) + FLOW_EPSILON;

  if (
    withinSegment(x, x1, x2) &&
    withinSegment(y, y1, y2) &&
    withinSegment(x, x3, x4) &&
    withinSegment(y, y3, y4)
  ) {
    return [x, y];
  }

  return null;
}

function findPolylineIntersectionPoints(lineA, lineB) {
  if (!lineA?.length || !lineB?.length || lineA.length < 2 || lineB.length < 2) return [];

  const intersections = [];

  for (let indexA = 0; indexA < lineA.length - 1; indexA += 1) {
    const segmentAStart = lineA[indexA];
    const segmentAEnd = lineA[indexA + 1];
    for (let indexB = 0; indexB < lineB.length - 1; indexB += 1) {
      const segmentBStart = lineB[indexB];
      const segmentBEnd = lineB[indexB + 1];
      const point = findSegmentIntersectionPoint(
        segmentAStart,
        segmentAEnd,
        segmentBStart,
        segmentBEnd
      );
      if (point) intersections.push(point);
    }
  }

  const seen = new Set();
  const uniqueIntersections = [];
  for (const point of intersections) {
    const roundedPoint = [Number(point[0].toFixed(4)), Number(point[1].toFixed(4))];
    const key = `${roundedPoint[0]}:${roundedPoint[1]}`;
    if (seen.has(key)) continue;
    seen.add(key);
    uniqueIntersections.push(roundedPoint);
  }

  return uniqueIntersections;
}

function getScreenPolylinePointAtDistanceMeta(pixelLineData, distanceFromStart) {
  if (!pixelLineData.length) return null;
  if (pixelLineData.length === 1) {
    return {
      point: pixelLineData[0],
      segmentIndex: 0,
      leftIndex: 0,
      rightIndex: 0
    };
  }

  const safeDistance = Number.isFinite(Number(distanceFromStart)) && Number(distanceFromStart) >= 0
    ? Number(distanceFromStart)
    : 0;
  let accumulated = 0;

  for (let index = 0; index < pixelLineData.length - 1; index += 1) {
    const [x1, y1] = pixelLineData[index];
    const [x2, y2] = pixelLineData[index + 1];
    const segmentLength = Math.hypot(x2 - x1, y2 - y1);
    if (segmentLength <= 0) continue;

    const nextAccumulated = accumulated + segmentLength;
    if (safeDistance <= nextAccumulated || index === pixelLineData.length - 2) {
      const segmentFraction = clamp((safeDistance - accumulated) / segmentLength, 0, 1);
      return {
        point: [x1 + (x2 - x1) * segmentFraction, y1 + (y2 - y1) * segmentFraction],
        segmentIndex: index,
        leftIndex: index,
        rightIndex: index + 1
      };
    }

    accumulated = nextAccumulated;
  }

  return {
    point: pixelLineData[pixelLineData.length - 1],
    segmentIndex: pixelLineData.length - 2,
    leftIndex: pixelLineData.length - 2,
    rightIndex: pixelLineData.length - 1
  };
}

function getPolylinePointAndAngleAtDistance(pixelLineData, distanceFromStart) {
  const pointMeta = getScreenPolylinePointAtDistanceMeta(pixelLineData, distanceFromStart);
  if (!pointMeta) {
    return {
      point: null,
      angle: 0,
      safeDistance: 0,
      lookDistance: 18,
      startPoint: null,
      endPoint: null,
      startLeftIndex: 0,
      startRightIndex: 0,
      endLeftIndex: 0,
      endRightIndex: 0
    };
  }

  const safeDistance = Number.isFinite(Number(distanceFromStart)) && Number(distanceFromStart) >= 0
    ? Number(distanceFromStart)
    : 0;
  const lookDistance = 18;
  const startMeta = getScreenPolylinePointAtDistanceMeta(pixelLineData, Math.max(0, safeDistance - lookDistance)) ?? pointMeta;
  const endMeta = getScreenPolylinePointAtDistanceMeta(pixelLineData, safeDistance + lookDistance) ?? pointMeta;
  const angle = Math.atan2(endMeta.point[1] - startMeta.point[1], endMeta.point[0] - startMeta.point[0]);
  return {
    point: pointMeta.point,
    angle: Number.isFinite(angle) ? angle : 0,
    safeDistance,
    lookDistance,
    startPoint: startMeta.point,
    endPoint: endMeta.point,
    startLeftIndex: startMeta.leftIndex,
    startRightIndex: startMeta.rightIndex,
    endLeftIndex: endMeta.leftIndex,
    endRightIndex: endMeta.rightIndex
  };
}

function getPolylineTotalLength(pixelLineData) {
  if (!Array.isArray(pixelLineData) || pixelLineData.length < 2) return 0;
  let total = 0;
  for (let index = 0; index < pixelLineData.length - 1; index += 1) {
    const [x1, y1] = pixelLineData[index];
    const [x2, y2] = pixelLineData[index + 1];
    total += Math.hypot(x2 - x1, y2 - y1);
  }
  return total;
}

function getSeriesGraphLabelDistance(pixelLineData, resolvedLabelTextScale) {
  const safeScale = Number.isFinite(Number(resolvedLabelTextScale)) && Number(resolvedLabelTextScale) > 0
    ? Number(resolvedLabelTextScale)
    : 1;
  const totalLength = getPolylineTotalLength(pixelLineData);
  if (totalLength <= 0) {
    return 36 * safeScale;
  }

  const preferred = totalLength * SERIES_GRAPH_LABEL_TUNING.startDistanceFraction;
  const minimum = SERIES_GRAPH_LABEL_TUNING.startDistanceMinimum * safeScale;
  const maximum = SERIES_GRAPH_LABEL_TUNING.startDistanceMaximum * safeScale;
  return Math.max(minimum, Math.min(preferred, maximum));
}

function getSeriesGraphLabelPadding(rpmLine, resolvedLabelTextScale) {
  const safeScale = Number.isFinite(Number(resolvedLabelTextScale)) && Number(resolvedLabelTextScale) > 0
    ? Number(resolvedLabelTextScale)
    : 1;
  const paddingY = 3 * safeScale;
  const paddingLeft = (rpmLine?.line_role === 'high' ? 5 : 2) * safeScale;
  const paddingRight = (rpmLine?.line_role === 'high' ? 2 : 5) * safeScale;
  return { paddingY, paddingLeft, paddingRight };
}

function buildSeriesGraphLegendGraphics(rpmLines, graphConfig, chartTheme, legendX = 1300, textSizeOffset = 0) {
  const firstRowY = 86;
  // Keep enlarged legend entries from colliding vertically while retaining
  // the renderer's existing canvas sizing.
  const rowHeight = 30;
  const lineWidth = 30;
  const labelGap = 10;

  return rpmLines
    .filter((line) => line?.display_label || line?.rpm != null)
    .flatMap((line, index) => {
      const color = resolveBandColor(line);
      const y = firstRowY + index * rowHeight;
      return [
        {
          type: 'line',
          left: legendX,
          top: y,
          shape: { x1: 0, y1: 0, x2: lineWidth, y2: 0 },
          style: {
            stroke: color,
            lineWidth: 3,
            lineDash: line?.line_role === 'low' ? [7, 5] : undefined
          },
          silent: true
        },
        {
          type: 'text',
          left: legendX + lineWidth + labelGap,
          top: y,
          style: {
            text: formatGraphLineValue(line.rpm, graphConfig, line),
            x: 0,
            y: 0,
            fill: chartTheme.text,
            font: `${16 + textSizeOffset}px ${chartTheme.fontFamily ?? 'sans-serif'}`,
            textVerticalAlign: 'middle'
          },
          silent: true
        }
      ];
    });
}

// Builds a denser smoothed curve from the original RPM points.
// We sample a monotone cubic interpolation so the displayed RPM lines and the
// filled band polygons can share the same contour.
export function buildSmoothedCurveSamples(lineData, samplesPerSegment = Math.max(1, Math.min(14, Math.ceil(600 / Math.max(1, lineData.length - 1))))) {
  if (lineData.length <= 2) return lineData.slice();

  const xs = lineData.map(([x]) => x);
  const ys = lineData.map(([, y]) => y);
  const deltas = [];
  for (let index = 0; index < xs.length - 1; index += 1) {
    const dx = xs[index + 1] - xs[index];
    if (dx <= 0) continue;
    deltas.push((ys[index + 1] - ys[index]) / dx);
  }
  if (deltas.length !== xs.length - 1) return lineData.slice();

  const tangents = new Array(xs.length).fill(0);
  tangents[0] = deltas[0];
  tangents[tangents.length - 1] = deltas[deltas.length - 1];

  for (let index = 1; index < xs.length - 1; index += 1) {
    const previousDelta = deltas[index - 1];
    const nextDelta = deltas[index];
    if (previousDelta === 0 || nextDelta === 0 || previousDelta * nextDelta <= 0) {
      tangents[index] = 0;
      continue;
    }
    tangents[index] = (previousDelta + nextDelta) / 2;
  }

  // Fritsch-Carlson limiter keeps the interpolation shape-preserving.
  for (let index = 0; index < deltas.length; index += 1) {
    const delta = deltas[index];
    if (delta === 0) {
      tangents[index] = 0;
      tangents[index + 1] = 0;
      continue;
    }

    const alpha = tangents[index] / delta;
    const beta = tangents[index + 1] / delta;
    const distance = alpha * alpha + beta * beta;
    if (distance > 9) {
      const scale = 3 / Math.sqrt(distance);
      tangents[index] = scale * alpha * delta;
      tangents[index + 1] = scale * beta * delta;
    }
  }

  const smoothed = [];
  for (let index = 0; index < xs.length - 1; index += 1) {
    const x0 = xs[index];
    const x1 = xs[index + 1];
    const y0 = ys[index];
    const y1 = ys[index + 1];
    const dx = x1 - x0;
    const m0 = tangents[index];
    const m1 = tangents[index + 1];

    if (index === 0) {
      smoothed.push([x0, y0]);
    }

    for (let step = 1; step < samplesPerSegment; step += 1) {
      const t = step / samplesPerSegment;
      const t2 = t * t;
      const t3 = t2 * t;
      const h00 = 2 * t3 - 3 * t2 + 1;
      const h10 = t3 - 2 * t2 + t;
      const h01 = -2 * t3 + 3 * t2;
      const h11 = t3 - t2;
      const x = x0 + dx * t;
      const y = h00 * y0 + h10 * dx * m0 + h01 * y1 + h11 * dx * m1;
      const boundedY = clamp(y, Math.min(y0, y1), Math.max(y0, y1));
      smoothed.push([x, boundedY]);
    }

    smoothed.push([x1, y1]);
  }

  return smoothed;
}

function buildCursorTooltipFormatter(graphConfig) {
  const airflowUnit = String(graphConfig?.graph_x_axis_unit ?? DEFAULT_GRAPH_CONFIG.graph_x_axis_unit).trim();
  const pressureUnit = String(graphConfig?.graph_y_axis_unit ?? DEFAULT_GRAPH_CONFIG.graph_y_axis_unit).trim();

  function formatReading(value, unit) {
    const formatted = formatTooltipCoordinateValue(value);
    return unit ? `${formatted} ${unit}` : formatted;
  }

  return (params) => {
    const cursorCoords = typeof window !== 'undefined' ? window.__ECHARTS_HOVER_COORDS__ : null;
    const items = Array.isArray(params) ? params : [params];
    const firstItem = items.find((item) => item) ?? null;
    const fallbackX = Array.isArray(firstItem?.value)
      ? firstItem.value[0]
      : firstItem?.axisValue;
    const fallbackY = Array.isArray(firstItem?.value) ? firstItem.value[1] : null;
    const cursorX = cursorCoords?.x ?? fallbackX;
    const cursorY = cursorCoords?.y ?? fallbackY;
    return `{cursor|Cursor}\nAirflow: ${formatReading(cursorX, airflowUnit)}\nPressure: ${formatReading(cursorY, pressureUnit)}`;
  };
}

export function buildCursorTooltipOption(chartTheme, graphConfig = null) {
  const chartFontFamily = chartTheme.fontFamily ?? 'sans-serif';
  return {
    trigger: 'axis',
    renderMode: 'richText',
    z: 9999999,
    axisPointer: {
      type: 'cross',
      snap: false,
      lineStyle: {
        type: 'dashed',
        lineDash: [8, 8],
        color: chartTheme.grid,
        width: 2
      },
      label: {
        show: false
      }
    },
    backgroundColor: chartTheme.background,
    borderColor: chartTheme.grid,
    borderWidth: 1,
    textStyle: {
      color: chartTheme.text,
      fontFamily: chartFontFamily,
      rich: {
        cursor: {
          fontWeight: 'bold'
        }
      }
    },
    padding: [8, 10],
    confine: true,
    formatter: buildCursorTooltipFormatter(graphConfig)
  };
}

function buildCursorPointGraphic(chartTheme, chartFontFamily, labelTextScale = 1) {
  const resolvedScale = Number.isFinite(Number(labelTextScale)) && Number(labelTextScale) > 0
    ? Number(labelTextScale)
    : 1;
  const markerFontSize = Math.max(16, Math.round(24 * resolvedScale));

  return {
    id: 'cursor-point-marker',
    type: 'text',
    silent: true,
    invisible: true,
    z: 9999999,
    x: 0,
    y: 0,
    style: {
      text: '+',
      fill: chartTheme.crosshairText ?? chartTheme.text,
      font: `bold ${markerFontSize}px ${chartFontFamily}`,
      textAlign: 'center',
      textVerticalAlign: 'middle',
      textBackgroundColor: 'transparent'
    }
  };
}

function buildTargetPointSeries(targetPoint) {
  const airflow = Number(targetPoint?.airflow);
  const pressure = Number(targetPoint?.pressure);
  if (!Number.isFinite(airflow) || !Number.isFinite(pressure)) return [];
  return [{
    name: 'Selected performance target',
    type: 'custom',
    coordinateSystem: 'cartesian2d',
    silent: true,
    tooltip: { show: false },
    showInLegend: false,
    data: [{ value: [airflow, pressure] }],
    renderItem(_params, api) {
      const point = api.coord([api.value(0), api.value(1)]);
      const size = 9;
      return {
        type: 'group',
        x: point[0],
        y: point[1],
        children: [
          { type: 'circle', shape: { cx: 0, cy: 0, r: size }, style: { fill: '#ffffff', stroke: '#dc2626', lineWidth: 3 } },
          { type: 'line', shape: { x1: -size - 5, y1: 0, x2: size + 5, y2: 0 }, style: { stroke: '#dc2626', lineWidth: 2 } },
          { type: 'line', shape: { x1: 0, y1: -size - 5, x2: 0, y2: size + 5 }, style: { stroke: '#dc2626', lineWidth: 2 } }
        ]
      };
    },
    z: 10000
  }];
}

// ---------------------------------------------------------------------------
// Geometry helpers
//
// Everything below in this section is about chart geometry in data-space:
// airflow values, pressure values, intersections, sampled curves, and polygon
// points for the shaded RPM bands.
//
// This section does not control text labels, font size, label offsets, or
// tooltip styling.
// ---------------------------------------------------------------------------

// Collects every x-position we want to care about when building filled RPM bands.
// That includes original RPM point flows, permissible-use flows, and any calculated
// intersection flows where clipping should create a new polygon corner.
function collectUniqueSortedFlows(rpmCurveEntries, permissibleBoundaryData, extraFlows = []) {
  const values = new Set();
  for (const [, lineData] of rpmCurveEntries) {
    for (const [airflow] of lineData) {
      values.add(airflow);
    }
  }
  for (const [airflow] of permissibleBoundaryData) {
    values.add(airflow);
  }
  for (const airflow of extraFlows) {
    values.add(airflow);
  }
  return Array.from(values).sort((a, b) => a - b);
}

// Finds x-positions where one RPM curve crosses the permissible-use boundary.
// Those extra x values are needed so the filled polygons stop exactly at the
// clipping boundary rather than only at existing point locations.
function findCurveBoundaryCrossings(lineData, permissibleBoundaryData) {
  if (lineData.length < 2 || permissibleBoundaryData.length < 2) return [];

  const rawFlows = collectUniqueSortedFlows([[0, lineData]], permissibleBoundaryData);
  const intersections = [];

  for (let index = 0; index < rawFlows.length - 1; index += 1) {
    const leftFlow = rawFlows[index];
    const rightFlow = rawFlows[index + 1];

    const curveLeft = interpolateYAtX(lineData, leftFlow);
    const curveRight = interpolateYAtX(lineData, rightFlow);
    const boundaryLeft = interpolateYAtX(permissibleBoundaryData, leftFlow);
    const boundaryRight = interpolateYAtX(permissibleBoundaryData, rightFlow);

    if (
      curveLeft == null ||
      curveRight == null ||
      boundaryLeft == null ||
      boundaryRight == null
    ) {
      continue;
    }

    const diffLeft = curveLeft - boundaryLeft;
    const diffRight = curveRight - boundaryRight;

    if (diffLeft === 0) intersections.push(leftFlow);
    if (diffRight === 0) intersections.push(rightFlow);

    if (diffLeft * diffRight < 0) {
      const ratio = diffLeft / (diffLeft - diffRight);
      intersections.push(leftFlow + (rightFlow - leftFlow) * ratio);
    }
  }

  return normalizeFlowValues(intersections);
}

function findBoundaryLevelCrossings(boundaryData, level) {
  if (boundaryData.length < 2) return [];
  const intersections = [];

  for (let index = 0; index < boundaryData.length - 1; index += 1) {
    const [leftFlow, leftValue] = boundaryData[index];
    const [rightFlow, rightValue] = boundaryData[index + 1];
    const diffLeft = leftValue - level;
    const diffRight = rightValue - level;

    if (diffLeft === 0) intersections.push(leftFlow);
    if (diffRight === 0) intersections.push(rightFlow);

    if (diffLeft * diffRight < 0) {
      const ratio = diffLeft / (diffLeft - diffRight);
      intersections.push(leftFlow + (rightFlow - leftFlow) * ratio);
    }
  }

  return normalizeFlowValues(intersections);
}

function getLowerBoundaryActivationFlow(lowerLineData, permissibleBoundaryData) {
  if (!permissibleBoundaryData.length) return null;

  if (!lowerLineData?.length) {
    return (
      findBoundaryLevelCrossings(permissibleBoundaryData, 0)[0] ??
      permissibleBoundaryData[0][0]
    );
  }

  const lowerStartFlow = lowerLineData[0][0];
  const lowerEndFlow = lowerLineData[lowerLineData.length - 1][0];
  const lowerBoundaryCrossings = findCurveBoundaryCrossings(
    lowerLineData,
    permissibleBoundaryData
  )
    .filter((airflow) => airflow >= lowerStartFlow && airflow <= lowerEndFlow)
    .sort((a, b) => a - b);

  return lowerBoundaryCrossings[0] ?? lowerStartFlow;
}

function buildBoundarySegmentPoints(boundaryData, startFlow, endFlow) {
  if (!boundaryData.length || startFlow == null || endFlow == null || startFlow === endFlow) {
    return [];
  }

  const minimumFlow = Math.min(startFlow, endFlow);
  const maximumFlow = Math.max(startFlow, endFlow);
  const segmentFlows = new Set([startFlow, endFlow]);

  for (const [airflow] of boundaryData) {
    if (airflow > minimumFlow && airflow < maximumFlow) {
      segmentFlows.add(airflow);
    }
  }

  return normalizeFlowValues(Array.from(segmentFlows))
    .map((airflow) => [airflow, interpolateYAtX(boundaryData, airflow)])
    .filter(([, value]) => value != null);
}

// Builds the final x-axis sample points used for band polygons.
// This is the key to getting band clipping to happen at the correct vertices.
function buildBandSampleFlows(rpmCurveEntries, permissibleBoundaryData, secondaryBoundaryData = []) {
  if (!permissibleBoundaryData.length && !secondaryBoundaryData.length) {
    return collectUniqueSortedFlows(rpmCurveEntries, permissibleBoundaryData);
  }

  const intersectionFlows = rpmCurveEntries.flatMap(([, lineData]) =>
    [
      ...findCurveBoundaryCrossings(lineData, permissibleBoundaryData),
      ...findCurveBoundaryCrossings(lineData, secondaryBoundaryData)
    ]
  );
  const boundaryToAxisCrossings = [
    ...findBoundaryLevelCrossings(permissibleBoundaryData, 0),
    ...findBoundaryLevelCrossings(secondaryBoundaryData, 0)
  ];

  return collectUniqueSortedFlows(
    rpmCurveEntries,
    [...permissibleBoundaryData, ...secondaryBoundaryData],
    [...intersectionFlows, ...boundaryToAxisCrossings]
  );
}

// Converts one RPM line into the visible top edge of a band.
// When clipping is enabled for the map page, the band's top edge is the lesser
// of the RPM pressure and the permissible-use boundary pressure.
function buildBandTopValues(
  lineData,
  flows,
  permissibleBoundaryData,
  clipRpmAreaToPermissibleUse,
  maximumVisibleFlow = null,
  allowPermissibleFallbackBeforeLineStart = false
) {
  if (!flows.length) return [];
  const minimumVisibleFlow = permissibleBoundaryData.length ? permissibleBoundaryData[0][0] : null;
  const lineStartFlow = lineData.length ? lineData[0][0] : null;
  const lineEndFlow = lineData.length ? lineData[lineData.length - 1][0] : null;

  return flows.map((airflow) => {
    const pressure = interpolateYAtX(lineData, airflow);
    if (!clipRpmAreaToPermissibleUse) return pressure;
    if (minimumVisibleFlow == null || maximumVisibleFlow == null) return null;
    if (airflow < minimumVisibleFlow || airflow > maximumVisibleFlow) return null;

    const permissibleBoundaryPressure = interpolateYAtX(permissibleBoundaryData, airflow);
    if (pressure == null) {
      if (
        allowPermissibleFallbackBeforeLineStart &&
        permissibleBoundaryPressure != null &&
        lineStartFlow != null &&
        airflow < lineStartFlow
      ) {
        return permissibleBoundaryPressure;
      }
      return null;
    }

    if (lineEndFlow != null && airflow > lineEndFlow) return pressure;
    return permissibleBoundaryPressure == null ? pressure : Math.min(pressure, permissibleBoundaryPressure);
  });
}

// Builds the lower boundary that a band should fill down to.
//
// The first band always fills down to the x-axis.
// Higher bands fill down to:
// - the lower RPM line while that line exists
// - the permissible boundary before the lower RPM line begins (so no band is
//   visible yet on the far left)
// - the x-axis after the lower RPM line ends (so higher bands can keep running
//   to the right after a lower line drops away)
function buildBandLowerBoundaryValues(
  lowerLineData,
  flows,
  permissibleBoundaryData,
  clipRpmAreaToPermissibleUse,
  maximumVisibleFlow = null
) {
  if (!flows.length) return [];
  if (!lowerLineData?.length) {
    if (!clipRpmAreaToPermissibleUse) return flows.map(() => 0);
    const minimumVisibleFlow = permissibleBoundaryData.length ? permissibleBoundaryData[0][0] : null;
    const activationFlow =
      getLowerBoundaryActivationFlow(lowerLineData, permissibleBoundaryData) ??
      minimumVisibleFlow;
    return flows.map((airflow) =>
      minimumVisibleFlow != null && maximumVisibleFlow != null && airflow >= minimumVisibleFlow && airflow <= maximumVisibleFlow
        ? airflow < activationFlow
          ? interpolateYAtX(permissibleBoundaryData, airflow)
          : 0
        : null
    );
  }

  const lowerStartFlow = lowerLineData[0][0];
  const lowerEndFlow = lowerLineData[lowerLineData.length - 1][0];
  const minimumVisibleFlow = permissibleBoundaryData.length ? permissibleBoundaryData[0][0] : null;
  const activationFlow =
    getLowerBoundaryActivationFlow(lowerLineData, permissibleBoundaryData) ??
    lowerStartFlow;

  return flows.map((airflow) => {
    if (!clipRpmAreaToPermissibleUse) {
      const lowerPressure = interpolateYAtX(lowerLineData, airflow);
      return lowerPressure ?? 0;
    }

    if (minimumVisibleFlow == null || maximumVisibleFlow == null) return null;
    if (airflow < minimumVisibleFlow || airflow > maximumVisibleFlow) return null;

    const permissibleBoundaryPressure = interpolateYAtX(permissibleBoundaryData, airflow);
    if (airflow < activationFlow) return permissibleBoundaryPressure;
    if (airflow > lowerEndFlow) return 0;

    const lowerPressure = interpolateYAtX(lowerLineData, airflow);
    return lowerPressure ?? 0;
  });
}

function interpolateBetweenSamples(leftFlow, rightFlow, leftValue, rightValue, ratio) {
  return [leftFlow + (rightFlow - leftFlow) * ratio, leftValue + (rightValue - leftValue) * ratio];
}

// Builds one or more polygons between a band top edge and its lower boundary.
// This version adds explicit transition vertices when a band starts or ends, so
// the polygon can meet the permissible boundary cleanly instead of closing with
// a vertical wall at the next sample point.
function buildBandPolygonsBetweenCurves(flows, upperCurve, lowerCurve) {
  const polygons = [];
  let topPoints = [];
  let bottomPoints = [];

  function pushCurrentPolygon() {
    if (topPoints.length >= 2 && bottomPoints.length >= 2) {
      polygons.push({
        topPoints: [...topPoints],
        bottomPoints: [...bottomPoints]
      });
    }
    topPoints = [];
    bottomPoints = [];
  }

  function appendPoint(airflow, upperValue, lowerValue) {
    topPoints.push([airflow, upperValue]);
    bottomPoints.push([airflow, lowerValue]);
  }

  for (let index = 0; index < flows.length - 1; index += 1) {
    const leftFlow = flows[index];
    const rightFlow = flows[index + 1];
    const upperLeft = upperCurve[index];
    const upperRight = upperCurve[index + 1];
    const lowerLeft = lowerCurve[index];
    const lowerRight = lowerCurve[index + 1];

    const leftVisible = upperLeft != null && lowerLeft != null && upperLeft >= lowerLeft;
    const rightVisible = upperRight != null && lowerRight != null && upperRight >= lowerRight;

    if (!leftVisible && !rightVisible) {
      pushCurrentPolygon();
      continue;
    }

    if (leftVisible && topPoints.length === 0) {
      appendPoint(leftFlow, upperLeft, lowerLeft);
    }

    const leftDiff =
      upperLeft != null && lowerLeft != null
        ? upperLeft - lowerLeft
        : null;
    const rightDiff =
      upperRight != null && lowerRight != null
        ? upperRight - lowerRight
        : null;

    if (!leftVisible && rightVisible) {
      if (leftDiff != null && rightDiff != null && leftDiff !== rightDiff) {
        const ratio = leftDiff / (leftDiff - rightDiff);
        const [transitionFlow, transitionUpper] = interpolateBetweenSamples(
          leftFlow,
          rightFlow,
          upperLeft,
          upperRight,
          ratio
        );
        const [, transitionLower] = interpolateBetweenSamples(
          leftFlow,
          rightFlow,
          lowerLeft,
          lowerRight,
          ratio
        );
        appendPoint(transitionFlow, transitionUpper, transitionLower);
      }
      appendPoint(rightFlow, upperRight, lowerRight);
      continue;
    }

    if (leftVisible && !rightVisible) {
      if (leftDiff != null && rightDiff != null && leftDiff !== rightDiff) {
        const ratio = leftDiff / (leftDiff - rightDiff);
        const [transitionFlow, transitionUpper] = interpolateBetweenSamples(
          leftFlow,
          rightFlow,
          upperLeft,
          upperRight,
          ratio
        );
        const [, transitionLower] = interpolateBetweenSamples(
          leftFlow,
          rightFlow,
          lowerLeft,
          lowerRight,
          ratio
        );
        appendPoint(transitionFlow, transitionUpper, transitionLower);
      }
      pushCurrentPolygon();
      continue;
    }

    if (leftVisible && rightVisible) {
      appendPoint(rightFlow, upperRight, lowerRight);
    }
  }

  pushCurrentPolygon();

  return polygons;
}

function attachLeftBoundarySegment(
  polygon,
  permissibleBoundaryData,
  upperStartFlow,
  lowerStartFlow
) {
  if (
    !polygon ||
    !permissibleBoundaryData.length ||
    upperStartFlow == null ||
    lowerStartFlow == null ||
    lowerStartFlow <= upperStartFlow
  ) {
    return polygon;
  }

  const boundarySegment = buildBoundarySegmentPoints(
    permissibleBoundaryData,
    upperStartFlow,
    lowerStartFlow
  );
  if (!boundarySegment.length) return polygon;

  return {
    ...polygon,
    leftBoundaryPoints: boundarySegment.slice().reverse()
  };
}

// When a clipped band starts on the permissible-use curve before its lower
// boundary becomes active, the first polygon's bottom edge must *not* run all
// the way back to the upper start airflow. If it does, ECharts closes that gap as
// a vertical wall. We trim the bottom edge so it begins at the lower-boundary
// activation airflow, then let the explicit permissible-use segment close the
// left edge cleanly.
function trimBottomBoundaryStart(polygon, startFlow) {
  if (!polygon || startFlow == null) return polygon;

  const originalPoints = polygon.bottomPoints ?? [];
  if (!originalPoints.length) return polygon;

  const trimmedPoints = [];

  for (let index = 0; index < originalPoints.length; index += 1) {
    const point = originalPoints[index];
    const [airflow, value] = point;

    if (airflow < startFlow) {
      continue;
    }

    if (!trimmedPoints.length && index > 0) {
      const [leftFlow, leftValue] = originalPoints[index - 1];
      if (leftFlow < startFlow && airflow > startFlow) {
        const ratio = (startFlow - leftFlow) / (airflow - leftFlow);
        const [, interpolatedValue] = interpolateBetweenSamples(
          leftFlow,
          airflow,
          leftValue,
          value,
          ratio
        );
        trimmedPoints.push([startFlow, interpolatedValue]);
      }
    }

    if (!trimmedPoints.length && airflow > startFlow) {
      trimmedPoints.push([startFlow, value]);
    }

    trimmedPoints.push(point);
  }

  return {
    ...polygon,
    bottomPoints: trimmedPoints.length ? trimmedPoints : originalPoints
  };
}

function alignPolygonToPermissibleBoundary(
  polygon,
  permissibleBoundaryData,
  upperStartFlow,
  lowerStartFlow
) {
  if (!polygon) return polygon;

  return attachLeftBoundarySegment(
    trimBottomBoundaryStart(polygon, lowerStartFlow),
    permissibleBoundaryData,
    upperStartFlow,
    lowerStartFlow
  );
}

function buildCurveSegmentPoints(lineData, startFlow, endFlow) {
  if (!lineData?.length || startFlow == null || endFlow == null || endFlow < startFlow) {
    return [];
  }

  const segmentPoints = [];
  const startValue = interpolateYAtX(lineData, startFlow);
  const endValue = interpolateYAtX(lineData, endFlow);

  if (startValue == null || endValue == null) {
    return [];
  }

  segmentPoints.push([startFlow, startValue]);

  for (const [airflow, pressure] of lineData) {
    if (airflow > startFlow && airflow < endFlow) {
      segmentPoints.push([airflow, pressure]);
    }
  }

  if (
    segmentPoints[segmentPoints.length - 1]?.[0] !== endFlow ||
    segmentPoints[segmentPoints.length - 1]?.[1] !== endValue
  ) {
    segmentPoints.push([endFlow, endValue]);
  }

  return segmentPoints;
}

function getFirstRelevantBoundaryFlow(boundaryFlows, minimumFlow = null) {
  const sortedFlows = normalizeFlowValues(boundaryFlows);
  if (minimumFlow == null) return sortedFlows[0] ?? null;
  return sortedFlows.find((flow) => flow >= minimumFlow - FLOW_EPSILON) ?? null;
}

function alignPolygonToBandStartPoints(polygon, upperLineData, lowerLineData) {
  if (!polygon || !upperLineData?.length) return polygon;

  const upperStartPoint = upperLineData[0];
  const lowerStartPoint = lowerLineData?.[0] ?? [0, 0];
  const topPoints = [...(polygon.topPoints ?? [])];
  const bottomPoints = [...(polygon.bottomPoints ?? [])];

  if (
    !topPoints.length ||
    topPoints[0][0] !== upperStartPoint[0] ||
    topPoints[0][1] !== upperStartPoint[1]
  ) {
    topPoints.unshift(upperStartPoint);
  }

  if (
    !bottomPoints.length ||
    bottomPoints[0][0] !== lowerStartPoint[0] ||
    bottomPoints[0][1] !== lowerStartPoint[1]
  ) {
    bottomPoints.unshift(lowerStartPoint);
  }

  return {
    ...polygon,
    topPoints,
    bottomPoints
  };
}

// Converts RPM curves into custom polygon series so the map page can render
// filled bands between adjacent RPM lines.
function buildRpmBandPolygonSeries(
  rpmCurveEntries,
  rpmLines,
  chartTheme,
  permissibleBoundaryData,
  lowerPermissibleBoundaryData = [],
  permissibleUseMode = 'dedicated',
  clipRpmAreaToPermissibleUse,
  maximumVisibleFlow = null,
  pressureAxisMax = null,
  fadedBandOpacity = CHART_STYLE.rpmBandFadedOpacity,
  graphConfig = DEFAULT_GRAPH_CONFIG
) {
  if (!rpmCurveEntries.length) return [];

  const shouldClipToPermissibleUse = clipRpmAreaToPermissibleUse && permissibleBoundaryData.length > 0;
  const shouldShadeLowerPermissibleUse =
    clipRpmAreaToPermissibleUse &&
    lowerPermissibleBoundaryData.length > 0 &&
    (permissibleUseMode === 'lower' || permissibleUseMode === 'both');
  const flows = buildBandSampleFlows(
    rpmCurveEntries,
    permissibleBoundaryData,
    lowerPermissibleBoundaryData
  );
  if (!flows.length) return [];
  const highestRpmLineData = rpmCurveEntries[rpmCurveEntries.length - 1]?.[1] ?? [];
  let lowerPermissibleClipData = lowerPermissibleBoundaryData;
  if (lowerPermissibleBoundaryData.length && highestRpmLineData.length) {
    const lowerStartFlow = lowerPermissibleBoundaryData[0][0];
    const lowerEndFlow = lowerPermissibleBoundaryData.at(-1)[0];
    const highestRpmEndFlow = highestRpmLineData.at(-1)[0];
    const crossingFlow = findCurveBoundaryCrossings(
      highestRpmLineData,
      lowerPermissibleBoundaryData
    ).find(
      (flow) =>
        flow >= lowerStartFlow - FLOW_EPSILON &&
        flow <= lowerEndFlow + FLOW_EPSILON
    );
    const transitionFlow = crossingFlow ?? Math.min(lowerEndFlow, highestRpmEndFlow);
    const lowerSegment = buildCurveSegmentPoints(
      lowerPermissibleBoundaryData,
      lowerStartFlow,
      transitionFlow
    );
    const highestRpmSegment = buildCurveSegmentPoints(
      highestRpmLineData,
      transitionFlow,
      highestRpmEndFlow
    );
    if (lowerSegment.length && highestRpmSegment.length) {
      lowerPermissibleClipData = [
        ...lowerSegment,
        ...highestRpmSegment.slice(1)
      ];
    }
  }
  const lineByRpm = new Map(
    rpmLines
      .map((line) => [Number(line?.rpm), line])
      .filter(([rpm]) => Number.isFinite(rpm))
  );

  // The first RPM band fills from the x-axis upward.
  // Later bands fill from the previous RPM curve upward.
  let previousLineData = null;

  return rpmCurveEntries.flatMap(([rpm, lineData], index) => {
    const rpmLine = lineByRpm.get(Number(rpm)) ?? rpmLines[index] ?? null;
    const bandColor = resolveBandColor(rpmLine, index);
    const fullCurrentCurve = buildBandTopValues(
      lineData,
      flows,
      permissibleBoundaryData,
      false,
      maximumVisibleFlow,
      false
    );
    const fullLowerBoundary = buildBandLowerBoundaryValues(
      previousLineData,
      flows,
      permissibleBoundaryData,
      false,
      maximumVisibleFlow
    );
    let fullPolygons = buildBandPolygonsBetweenCurves(flows, fullCurrentCurve, fullLowerBoundary);
    let lowerNoGoPolygons = [];
    if (shouldShadeLowerPermissibleUse) {
      const fullBandTopCurve = fullCurrentCurve;
      const lowerNoGoTop = flows.map((airflow, flowIndex) => {
        const currentValue = fullBandTopCurve[flowIndex];
        const lowerBoundaryValue = interpolateYAtX(lowerPermissibleClipData, airflow);
        if (currentValue == null || lowerBoundaryValue == null) return null;
        return Math.min(currentValue, lowerBoundaryValue);
      });
      lowerNoGoPolygons = buildBandPolygonsBetweenCurves(
        flows,
        lowerNoGoTop,
        fullLowerBoundary
      );
    }
    const currentCurve = buildBandTopValues(
      lineData,
      flows,
      permissibleBoundaryData,
      shouldClipToPermissibleUse,
      maximumVisibleFlow,
      previousLineData == null
    );
    const lowerBoundary = buildBandLowerBoundaryValues(
      previousLineData,
      flows,
      permissibleBoundaryData,
      shouldClipToPermissibleUse,
      maximumVisibleFlow
    );
    let normalLowerBoundary = lowerBoundary;
    if (shouldShadeLowerPermissibleUse) {
      normalLowerBoundary = flows.map((airflow, flowIndex) => {
        const bandLowerValue = lowerBoundary[flowIndex];
        const permissibleLowerValue = interpolateYAtX(lowerPermissibleClipData, airflow);
        if (bandLowerValue == null) return null;
        if (permissibleLowerValue == null) return bandLowerValue;
        return Math.max(bandLowerValue, permissibleLowerValue);
      });
    }
    let polygons = buildBandPolygonsBetweenCurves(flows, currentCurve, normalLowerBoundary);

    if (fullPolygons.length) {
      fullPolygons = [
        alignPolygonToBandStartPoints(fullPolygons[0], lineData, previousLineData),
        ...fullPolygons.slice(1)
      ];
    }

    if (shouldClipToPermissibleUse && polygons.length) {
      const upperStartFlow = polygons[0].topPoints[0]?.[0] ?? null;
      const lowerStartFlow =
        getLowerBoundaryActivationFlow(previousLineData, permissibleBoundaryData) ??
        upperStartFlow;
      // First trim the polygon's lower edge so it starts where the lower
      // boundary actually becomes valid for this band.
      polygons = [
        alignPolygonToPermissibleBoundary(
          polygons[0],
          permissibleBoundaryData,
          upperStartFlow,
          lowerStartFlow
        ),
        ...polygons.slice(1)
      ];

    }

    previousLineData = lineData;

    const series = [];

    if (shouldClipToPermissibleUse && fullPolygons.length && pressureAxisMax != null) {
      series.push({
        name: `${formatGraphLineValue(rpm, graphConfig)} band faded`,
        type: 'custom',
        coordinateSystem: 'cartesian2d',
        renderItem(params, api) {
          const polygon = fullPolygons[params.dataIndex];
          if (!polygon) return null;
          const polygonPoints = [
            ...polygon.topPoints,
            ...polygon.bottomPoints.slice().reverse()
          ];
          if (!polygonPoints.length) return null;

          const points = polygonPoints.map(([x, y]) => api.coord([x, y]));

          return {
            type: 'polygon',
            shape: { points },
            clipPath: {
              type: 'polygon',
              shape: {
                points: (() => {
                  const boundaryEnd = permissibleBoundaryData[permissibleBoundaryData.length - 1];
                  return [
                    api.coord([0, pressureAxisMax]),
                    api.coord([0, 0]),
                    ...permissibleBoundaryData.map(([x, y]) => api.coord([x, y])),
                    api.coord([boundaryEnd[0], pressureAxisMax])
                  ];
                })()
              }
            },
            style: {
              fill: bandColor,
              opacity: fadedBandOpacity,
              stroke: bandColor,
              lineWidth: 3
            },
            silent: true
          };
        },
        data: fullPolygons.map((_, polygonIndex) => polygonIndex),
        emphasis: { disabled: true },
        tooltip: { show: false },
        silent: true,
        z: -20 - index
      });
    }

    if (shouldShadeLowerPermissibleUse && lowerNoGoPolygons.length) {
      series.push({
        name: `${formatGraphLineValue(rpm, graphConfig)} lower permissible band faded`,
        type: 'custom',
        coordinateSystem: 'cartesian2d',
        renderItem(params, api) {
          const polygon = lowerNoGoPolygons[params.dataIndex];
          if (!polygon) return null;
          const polygonPoints = [
            ...polygon.topPoints,
            ...polygon.bottomPoints.slice().reverse()
          ];
          if (!polygonPoints.length) return null;
          const points = polygonPoints.map(([x, y]) => api.coord([x, y]));
          return {
            type: 'polygon',
            shape: { points },
            style: {
              fill: bandColor,
              opacity: fadedBandOpacity,
              stroke: bandColor,
              lineWidth: 3
            },
            silent: true
          };
        },
        data: lowerNoGoPolygons.map((_, polygonIndex) => polygonIndex),
        emphasis: { disabled: true },
        tooltip: { show: false },
        silent: true,
        // Keep the lower shaded bands above the opaque normal bands, just as
        // the upper shaded bands are kept above their normal counterparts.
        z: 50 - index
      });
    }

    series.push({
      name: `${formatGraphLineValue(rpm, graphConfig)} band`,
      type: 'custom',
      coordinateSystem: 'cartesian2d',
      renderItem(params, api) {
        const polygon = polygons[params.dataIndex];
        if (!polygon) return null;
        const polygonPoints = [
          ...polygon.topPoints,
          ...polygon.bottomPoints.slice().reverse()
        ];
        if (!polygonPoints.length) return null;
        const points = polygonPoints.map(([x, y]) => api.coord([x, y]));
        const clipPoints =
          shouldClipToPermissibleUse && maximumVisibleFlow != null && pressureAxisMax != null
            ? (() => {
                const boundaryStart = permissibleBoundaryData[0];
                const boundaryEnd = permissibleBoundaryData[permissibleBoundaryData.length - 1];
                return [
                  api.coord([boundaryEnd[0], pressureAxisMax]),
                  api.coord([maximumVisibleFlow, pressureAxisMax]),
                  api.coord([maximumVisibleFlow, 0]),
                  api.coord([boundaryStart[0], 0]),
                  ...permissibleBoundaryData.map(([x, y]) => api.coord([x, y]))
                ];
              })()
            : null;
        return {
          type: 'polygon',
          shape: { points },
          ...(clipPoints
            ? {
                clipPath: {
                  type: 'polygon',
                  shape: { points: clipPoints }
                }
              }
            : {}),
          style: {
            fill: bandColor,
            stroke: 'none'
          },
          silent: true
        };
      },
      data: polygons.map((_, polygonIndex) => polygonIndex),
      emphasis: { disabled: true },
      tooltip: { show: false },
      silent: true,
      z: -10 - index
    });

    return series;
  });
}

// ---------------------------------------------------------------------------
// RPM line series
//
// This section is separate from the geometry helpers above.
// It controls:
// - visible RPM curves
// - shaded RPM band series
// - the hidden helper line used only to place the RPM text labels
// ---------------------------------------------------------------------------

// Builds the visible RPM curves and, when not editing, their shaded band areas.
function buildRpmSeries(
  rpmLines,
  rpmPoints,
  chartTheme,
  includeDragHandles,
  permissibleBoundaryData,
  lowerPermissibleBoundaryData,
  permissibleUseMode,
  clipRpmAreaToPermissibleUse,
  showRpmBandShading,
  maximumVisibleFlow = null,
  pressureAxisMax = null,
  rpmBandLabelColor = null,
  fadedBandOpacity = CHART_STYLE.rpmBandFadedOpacity,
  graphConfig = DEFAULT_GRAPH_CONFIG,
  labelTextScale = 1,
  graphMode = 'product',
  colorRpmLinesByBand = false,
  showSeriesGraphLineLabels = true,
  showSeriesGraphLegend = false,
  seriesGraphLegendX = 1300,
  seriesGraphGridRight = '20%',
  textSizeOffset = 0
) {
  const resolvedLabelTextScale = Number.isFinite(Number(labelTextScale)) && Number(labelTextScale) > 0
    ? Number(labelTextScale)
    : 1;
  const resolvedTextSizeOffset = Number.isFinite(Number(textSizeOffset)) ? Number(textSizeOffset) : 0;
  const normalizedGraphMode = String(graphMode || '').trim().toLowerCase();

  function buildBandLabelAnchorData(lineData) {
    if (lineData.length < 2) return lineData;

    let anchorEndIndex = lineData.length - 1;
    if (pressureAxisMax != null) {
      const minimumSafePressure = pressureAxisMax * 0.12;
      while (anchorEndIndex > 1 && lineData[anchorEndIndex][1] < minimumSafePressure) {
        anchorEndIndex -= 1;
      }
    }

    const previousPoint = lineData[Math.max(0, anchorEndIndex - 1)];
    const endPoint = lineData[anchorEndIndex];
    const insetRatio = anchorEndIndex < lineData.length - 1 ? 0.82 : 0.88;
    const insetPoint = interpolateBetweenSamples(
      previousPoint[0],
      endPoint[0],
      previousPoint[1],
      endPoint[1],
      insetRatio
    );

    return [...lineData.slice(0, Math.max(0, anchorEndIndex - 1)), insetPoint];
  }

  const chartFontFamily = chartTheme.fontFamily ?? 'sans-serif';
  const byLine = new Map();
  const rpmByLineId = Object.fromEntries(rpmLines.map((line) => [String(line.id), line.rpm]));
  for (const point of rpmPoints) {
    // Series payloads use synthetic line IDs so a low/high pair must remain
    // separate even when two products share the same RPM. Product payloads
    // may not include line IDs, so retain RPM as the fallback grouping key.
    const lineId = point.rpm_line_id ?? '';
    const key = lineId !== ''
      ? `line:${String(lineId)}`
      : `rpm:${String(point.rpm ?? '')}`;
    if (!byLine.has(key)) byLine.set(key, []);
    byLine.get(key).push({
      value: [Number(point.airflow ?? 0), Number(point.pressure ?? 0)],
      id: point.id,
      rpm: point.rpm ?? rpmByLineId[String(point.rpm_line_id)] ?? point.rpm,
      rpm_line_id: point.rpm_line_id
    });
  }

  const lineById = new Map(rpmLines.map((line) => [`line:${String(line.id)}`, line]));
  const lineByRpm = new Map(
    rpmLines
      .map((line) => [`rpm:${String(line.rpm)}`, line])
  );
  const lineEntries = [...byLine.entries()]
    .map(([key, points]) => ({
      line: lineById.get(key) ?? lineByRpm.get(key) ?? null,
      points
    }))
    .filter(({ line, points }) => line?.rpm != null || points.some((point) => point.rpm != null))
    .sort((a, b) => Number(a.line?.rpm ?? a.points[0]?.rpm) - Number(b.line?.rpm ?? b.points[0]?.rpm));

  const series = [];
  const rpmCurveEntries = [];
  const useBandLineColors = colorRpmLinesByBand || (normalizedGraphMode === 'product' && showRpmBandShading);
  for (const [idx, entry] of lineEntries.entries()) {
    const rpmLine = entry.line;
    const rpm = Number(rpmLine?.rpm ?? entry.points[0]?.rpm);
    const pointsAtRpm = entry.points;
    const hasMultiplePoints = pointsAtRpm.length > 1;
    const bandColor = resolveBandColor(rpmLine, idx);
    const isSeriesGraphLine = Boolean(rpmLine?.line_role);
    const lineColor = useBandLineColors
      ? bandColor
      : isSeriesGraphLine
        ? bandColor
        : CHART_STYLE.rpmLineColor;
    const lineShadowColor = isSeriesGraphLine ? 'rgba(255, 255, 255, 1)' : undefined;
    const rawLineData = pointsAtRpm
      .map((point) => [point.value[0], point.value[1]])
      .sort((a, b) => a[0] - b[0]);
    const displayLineData =
      hasMultiplePoints
        ? buildSmoothedCurveSamples(rawLineData)
        : rawLineData;
    rpmCurveEntries.push([rpm, displayLineData]);

    const curveId = `rpm-curve-${idx}`;
    series.push({
      id: curveId,
      triggerEvent: 'line',
      name: formatGraphLineValue(rpm, graphConfig, rpmLine),
      type: 'line',
      smooth: false,
      data: displayLineData,
      label: { show: false },
      showSymbol: showSeriesGraphLegend ? false : !includeDragHandles,
      symbol: showSeriesGraphLegend ? 'none' : 'circle',
      symbolSize: !includeDragHandles ? SERIES_GRAPH_POINT_SIZE : 0,
      lineStyle: {
          width: hasMultiplePoints ? 2 : includeDragHandles ? 0 : 1,
          color: lineColor,
          type: isSeriesGraphLine && rpmLine?.line_role === 'low' ? 'dashed' : 'solid',
          shadowColor: lineShadowColor,
          shadowBlur: isSeriesGraphLine ? 9 * resolvedLabelTextScale : 0,
          shadowOffsetX: 0,
          shadowOffsetY: 0
      },
      itemStyle: {
        color: lineColor
      },
      color: lineColor,
      areaStyle: undefined,
      emphasis: {
        focus: 'series',
        scale: true,
        scaleSize: 1.6,
        showSymbol: true,
        symbolSize: 16
      },
      z: includeDragHandles ? 100 + idx * 2 : lineEntries.length - idx
    });

    if (!includeDragHandles && displayLineData.length) {
      if (isSeriesGraphLine && showSeriesGraphLineLabels) {
        const labelText = formatGraphLineValue(rpm, graphConfig, rpmLine);
        series.push({
          name: `${labelText} label`,
          id: `${curveId}-label`,
          type: 'custom',
          coordinateSystem: 'cartesian2d',
          silent: true,
          tooltip: { show: false },
          showInLegend: false,
          emphasis: { focus: 'none' },
          data: [{ value: [0] }],
          renderItem(params, api) {
            const linePixels = displayLineData.map(([x, y]) => api.coord([x, y]));
            const labelDistance = getSeriesGraphLabelDistance(linePixels, resolvedLabelTextScale);
            const labelPlacement = getPolylinePointAndAngleAtDistance(linePixels, labelDistance);
            const labelPoint = labelPlacement.point ?? linePixels[0] ?? [0, 0];
            const lineAngle = labelPlacement.angle ?? 0;
            const rotation = -lineAngle;
            const normalAngle = lineAngle - Math.PI / 2;
            const normalOffset = (rpmLine?.line_role === 'high'
              ? SERIES_GRAPH_LABEL_TUNING.highLineNormalOffset
              : SERIES_GRAPH_LABEL_TUNING.lowLineNormalOffset) * resolvedLabelTextScale;
            const verticalNudge = (rpmLine?.line_role === 'high'
              ? SERIES_GRAPH_LABEL_TUNING.highLineVerticalNudge
              : SERIES_GRAPH_LABEL_TUNING.lowLineVerticalNudge) * resolvedLabelTextScale;
            const finalLabelPoint = [
              labelPoint[0] + Math.cos(normalAngle) * normalOffset,
              labelPoint[1] + Math.sin(normalAngle) * normalOffset + verticalNudge
            ];
            const { paddingY, paddingLeft, paddingRight } =
              getSeriesGraphLabelPadding(rpmLine, resolvedLabelTextScale);
            return {
              type: 'text',
              style: {
                text: labelText,
                x: finalLabelPoint[0],
                y: finalLabelPoint[1] + SERIES_GRAPH_LABEL_Y_OFFSET,
                fill: lineColor,
                font: `${SERIES_GRAPH_LABEL_FONT_SIZE * resolvedLabelTextScale + resolvedTextSizeOffset}px ${chartFontFamily}`,
                textAlign: 'center',
                textVerticalAlign: 'middle',
                backgroundColor: 'rgba(255, 255, 255, 0.96)',
                padding: [paddingY, paddingRight, paddingY, paddingLeft],
                borderRadius: 4
              },
              rotation,
              origin: [finalLabelPoint[0], finalLabelPoint[1]],
              silent: true
            };
          },
          z: 20000
        });
      } else if (normalizedGraphMode === 'series' && showSeriesGraphLineLabels) {
        const labelUsesBandStyling = showRpmBandShading;
        const reversedLineData = displayLineData.slice().reverse();
        const labelAnchorData = labelUsesBandStyling
          ? buildBandLabelAnchorData(reversedLineData)
          : reversedLineData;
        const labelColor = labelUsesBandStyling ? (rpmBandLabelColor ?? chartTheme.text) : chartTheme.text;
        const leaderColor = toRgbaColor(labelColor, 0.82) ?? labelColor;
        const leaderStrokeWidth = Math.max(2.25, 2.4 * resolvedLabelTextScale);

        series.push({
          name: `${formatGraphLineValue(rpm, graphConfig, rpmLine)} label`,
          id: `${curveId}-label`,
          type: 'custom',
          coordinateSystem: 'cartesian2d',
          silent: true,
          tooltip: { show: false },
          showInLegend: false,
          lineStyle: { width: 0, opacity: 0 },
          data: [{ value: labelAnchorData[labelAnchorData.length - 1] ?? reversedLineData[0] ?? [0, 0] }],
          renderItem(params, api) {
            const anchorX = api.value(0);
            const anchorY = api.value(1);
            const anchorPoint = api.coord([anchorX, anchorY]);
            const { textOffsetX, textOffsetY, leaderTailOffsetY } = FULL_CHART_LABEL_LAYOUT.seriesGraphLine;
            const textPoint = [anchorPoint[0] + textOffsetX, anchorPoint[1] + textOffsetY];
            const linePoints = reversedLineData.map(([x, y]) => api.coord([x, y]));
            const leaderStartPoint = findNearestPointOnPolyline(linePoints, textPoint) ?? anchorPoint;

            return {
              type: 'group',
              children: [
                {
                  type: 'line',
                  shape: {
                    x1: leaderStartPoint[0],
                    y1: leaderStartPoint[1],
                    x2: textPoint[0],
                    y2: textPoint[1] - leaderTailOffsetY
                  },
                  style: {
                    stroke: leaderColor,
                    lineWidth: leaderStrokeWidth,
                    opacity: 0.9,
                    lineDash: [4, 4],
                    lineCap: 'round'
                  },
                  silent: true
                },
                {
                  type: 'text',
                  style: {
                    text: formatGraphLineValue(rpm, graphConfig, rpmLine),
                    x: textPoint[0],
                    y: textPoint[1],
                    fill: labelColor,
                    font: `${CHART_STYLE.dragHandleFontSize * resolvedLabelTextScale + resolvedTextSizeOffset}px ${chartFontFamily}`,
                    textAlign: 'center',
                    textVerticalAlign: 'middle',
                    backgroundColor: 'rgba(255, 255, 255, 0.92)',
                    padding: [3 * resolvedLabelTextScale, 6 * resolvedLabelTextScale],
                    borderRadius: 4
                  },
                  silent: true
                }
              ]
            };
          },
          z: 20000
        });
      } else if (normalizedGraphMode !== 'series') {
        const reversedLineData = displayLineData.slice().reverse();
        const labelAnchorData = buildBandLabelAnchorData(reversedLineData);
        const labelPoint = labelAnchorData[labelAnchorData.length - 1] ?? reversedLineData[0] ?? [0, 0];

        series.push({
          name: `${formatGraphLineValue(rpm, graphConfig, rpmLine)} label`,
          id: `${curveId}-label`,
          type: 'custom',
          coordinateSystem: 'cartesian2d',
          silent: true,
          tooltip: { show: false },
          showInLegend: false,
          emphasis: { focus: 'none' },
          data: [{ value: labelPoint }],
          renderItem(params, api) {
            const anchorX = api.value(0);
            const anchorY = api.value(1);
            const anchorPoint = api.coord([anchorX, anchorY]);
            const { textOffsetX, textOffsetY } = FULL_CHART_LABEL_LAYOUT.productGraphLine;
            return {
              type: 'text',
              style: {
                text: formatGraphLineValue(rpm, graphConfig, rpmLine),
                x: anchorPoint[0] + textOffsetX,
                y: anchorPoint[1] + textOffsetY,
                fill: '#000000',
                font: `${CHART_STYLE.dragHandleFontSize * resolvedLabelTextScale + resolvedTextSizeOffset}px ${chartFontFamily}`,
                textAlign: 'center',
                textVerticalAlign: 'middle',
                backgroundColor: 'rgba(255, 255, 255, 0.96)',
                padding: [3 * resolvedLabelTextScale, 6 * resolvedLabelTextScale],
                borderRadius: 4
              },
              silent: true
            };
          },
          z: 20000
        });
      }
    }

    if (
      showRpmBandShading &&
      !includeDragHandles &&
      !clipRpmAreaToPermissibleUse &&
      hasMultiplePoints
    ) {
      series.push({
        name: `${formatGraphLineValue(rpm, graphConfig, rpmLine)} area`,
        type: 'line',
        smooth: false,
        data: displayLineData,
        showSymbol: false,
        lineStyle: { width: 0, opacity: 0 },
        areaStyle: { color: bandColor },
        emphasis: { disabled: true },
        tooltip: { show: false },
        z: Math.max(0, lineEntries.length - idx - 1)
      });
    }

    if (!includeDragHandles) continue;

    series.push({
      name: formatGraphLineValue(rpm, graphConfig, rpmLine),
      type: 'scatter',
      data: pointsAtRpm.map((point) => ({
        value: [point.value[0], point.value[1]],
        id: point.id,
        rpm: point.rpm,
        rpm_line_id: point.rpm_line_id,
        pointType: 'rpm'
      })),
      symbol: 'circle',
      symbolSize: 14, // Drag points: This is the interactive handle for RPM points, so it needs to be big enough to grab easily. The actual point is centered and smaller, with the rest of the area being transparent for easier interaction.
      itemStyle: { borderColor: '#000000', borderWidth: 2 },
      draggable: true,
      showInLegend: false,
      emphasis: {
        focus: 'series',
        scale: true,
        scaleSize: 1.6,
        itemStyle: { borderColor: '#000000', borderWidth: 2 }
      },
      z: 10000 + idx * 2 + 1
    });
  }

  if (showRpmBandShading) {
    series.unshift(
      ...buildRpmBandPolygonSeries(
        rpmCurveEntries,
        rpmLines,
        chartTheme,
        permissibleBoundaryData,
        lowerPermissibleBoundaryData,
        permissibleUseMode,
        clipRpmAreaToPermissibleUse,
        maximumVisibleFlow,
        pressureAxisMax,
        fadedBandOpacity,
        graphConfig
      )
    );
  }

  return { series, rpmCurveEntries };
}

function getLineDefinitionByLabel(label) {
  return FULL_CHART_LINE_DEFINITIONS.find((definition) => definition.label === label) ?? null;
}

function buildDecoratedOverlayLineSeries({
  name,
  data,
  color,
  lineWidth,
  smooth,
  yAxisIndex = 1,
  z = 999
}) {
  const outlineWidth = lineWidth + OVERLAY_LINE_DECORATION.outline.width;
  const glowWidth = lineWidth + OVERLAY_LINE_DECORATION.glow.width;

  return [
    {
      name: `${name} glow`,
      type: 'line',
      smooth,
      data,
      showSymbol: false,
      yAxisIndex,
      itemStyle: {
        color: OVERLAY_LINE_DECORATION.glow.color
      },
      lineStyle: {
        width: glowWidth,
        color: OVERLAY_LINE_DECORATION.glow.color,
        opacity: OVERLAY_LINE_DECORATION.glow.opacity,
        cap: 'round',
        join: 'round'
      },
      emphasis: { disabled: true },
      tooltip: { show: false },
      silent: true,
      z: z - 2
    },
    {
      name: `${name} outline`,
      type: 'line',
      smooth,
      data,
      showSymbol: false,
      yAxisIndex,
      itemStyle: {
        color: OVERLAY_LINE_DECORATION.outline.color
      },
      lineStyle: {
        width: outlineWidth,
        color: OVERLAY_LINE_DECORATION.outline.color,
        opacity: OVERLAY_LINE_DECORATION.outline.opacity,
        cap: 'round',
        join: 'round'
      },
      emphasis: { disabled: true },
      tooltip: { show: false },
      silent: true,
      z: z - 1
    },
    {
      name,
      type: 'line',
      smooth,
      data,
      showSymbol: false,
      yAxisIndex,
      itemStyle: { color },
      lineStyle: {
        width: lineWidth,
        color,
        cap: 'round',
        join: 'round'
      },
      emphasis: { disabled: true },
      tooltip: { show: false },
      silent: true,
      z
    }
  ];
}

// ---------------------------------------------------------------------------
// Overlay line series
//
// These are the efficiency / permissible lines on the main pressure axis.
// ---------------------------------------------------------------------------

// Builds the efficiency and permissible-use line series that sit on the
// main pressure axis.
function buildEfficiencyAndPermissibleSeries(
  points,
  chartTheme,
  includeDragHandles,
  lineDefinitions,
  { permissibleLabelColor = null } = {},
  labelTextScale = 1,
  permissibleLabelOffset = null,
  textSizeOffset = 0
) {
  const resolvedLabelTextScale = Number.isFinite(Number(labelTextScale)) && Number(labelTextScale) > 0
    ? Number(labelTextScale)
    : 1;
  const resolvedTextSizeOffset = Number.isFinite(Number(textSizeOffset)) ? Number(textSizeOffset) : 0;
  const resolvedPermissibleLabelOffset = {
    x: Number.isFinite(Number(permissibleLabelOffset?.x)) ? Number(permissibleLabelOffset.x) : 0,
    y: Number.isFinite(Number(permissibleLabelOffset?.y)) ? Number(permissibleLabelOffset.y) : 0
  };
  const series = [];

  for (const definition of lineDefinitions) {
    const lineData = points
      .filter((point) => point[definition.key] != null)
      .map((point) => [Number(point.airflow ?? 0), Number(point[definition.key] ?? 0)])
      .sort((a, b) => a[0] - b[0]);

    if (!lineData.length) continue;

    const color = chartTheme[definition.colorKey];
    const smooth = false;
    const displayLineData = buildSmoothedCurveSamples(lineData);

    series.push(
      ...buildDecoratedOverlayLineSeries({
        name: definition.label,
        data: displayLineData,
        color,
        lineWidth: definition.lineWidth,
        smooth,
        yAxisIndex: 0,
        z: 999
      })
    );

    if (!includeDragHandles && definition.key === 'permissible_use' && lineData.length >= 2) {
      const anchorPoint = lineData[lineData.length - 1] ?? null;

      if (!anchorPoint) {
        continue;
      }

      series.push({
        name: 'Permissible Use Label',
        type: 'custom',
        coordinateSystem: 'cartesian2d',
        xAxisIndex: 0,
        yAxisIndex: 0,
        silent: true,
        tooltip: { show: false },
        emphasis: { disabled: true },
        data: [{ value: [anchorPoint[0], anchorPoint[1]] }],
        renderItem(params, api) {
          const x = api.value(0);
          const y = api.value(1);
          const anchor = api.coord([x, y]);
          // Pixel offsets after anchoring the label:
          // rightOffsetPixels: negative = left, positive = right
          // verticalOffsetPixels: negative = up, positive = down
          const rightOffsetPixels = FULL_CHART_LABEL_LAYOUT.permissibleUse.rightOffsetPixels + resolvedPermissibleLabelOffset.x;
          const verticalOffsetPixels = FULL_CHART_LABEL_LAYOUT.permissibleUse.verticalOffsetPixels + resolvedPermissibleLabelOffset.y;
          const rotation = 0;

          return {
            type: 'text',
            x: anchor[0] + rightOffsetPixels,
            y: anchor[1] + verticalOffsetPixels,
            rotation,
            style: {
              text: '⬇️ Permissible Use',
              fill: permissibleLabelColor ?? chartTheme.text,
              backgroundColor: 'rgba(255, 255, 255, 0.92)',
              padding: [3 * resolvedLabelTextScale, 6 * resolvedLabelTextScale],
              borderRadius: 4,
              font: `${CHART_STYLE.permissibleLabelFontSize * resolvedLabelTextScale + resolvedTextSizeOffset}px ${chartTheme.fontFamily ?? 'sans-serif'}`,
              textAlign: 'center',
              textVerticalAlign: 'middle'
            },
            silent: true,
            z: 5000
          };
        },
        z: 5000
      });
    }

    if (!includeDragHandles) continue;

    series.push({
      name: definition.label,
      type: 'scatter',
      data: points
        .filter((point) => point[definition.key] != null)
        .map((point) => ({
          value: [point.airflow ?? 0, point[definition.key] ?? 0],
          id: point.id,
          lineKey: definition.key,
          pointType: 'efficiency'
        })),
      draggable: true,
      showInLegend: false,
      itemStyle: { borderColor: '#000000', borderWidth: 2 },
      symbolSize: 14, // Drag points: This is the interactive handle for efficiency/permissible points, so it needs to be big enough to grab easily. The actual point is centered and smaller, with the rest of the area being transparent for easier interaction.
      emphasis: {
        focus: 'series',
        scale: true,
        scaleSize: 1.6,
        itemStyle: { borderColor: '#000000', borderWidth: 2 }
      },
      yAxisIndex: 0,
      z: 1000
    });
  }

  return series;
}

// ---------------------------------------------------------------------------
// Final shared chart builder
//
// This is the single shared chart-definition entry point used by:
// - the live fan map page
// - the entry-page chart
// - the ECharts-based product graph image renderer
// ---------------------------------------------------------------------------

// Shared chart builder used by:
// - the map page
// - the entry-page chart
// - any other frontend full fan-map style chart
export function buildFullChartOption({
  rpmLines,
  rpmPoints,
  efficiencyPoints,
  chartTheme,
  title,
  graphConfig = null,
  includeDragHandles = false,
  clipRpmAreaToPermissibleUse = false,
  permissibleUseMode = 'both',
  showRpmBandShading = true,
  showSecondaryAxis = true,
  flowAxisMaxOverride = null,
  pressureAxisMaxOverride = null,
  tooltip = null,
  graphStyle = null,
  adaptGraphBackgroundToTheme = false,
  labelTextScale = 1,
  permissibleLabelOffset = null,
  graphMode = 'product',
  colorRpmLinesByBand = false,
  showSeriesGraphLineLabels = true,
  showSeriesGraphLegend = false,
  seriesGraphLegendX = 1300,
  seriesGraphGridRight = '20%',
  textSizeOffset = 0,
  targetPoint = null
}) {
  const resolvedLabelTextScale = Number.isFinite(Number(labelTextScale)) && Number(labelTextScale) > 0
    ? Number(labelTextScale)
    : 1;
  const resolvedTextSizeOffset = Number.isFinite(Number(textSizeOffset)) ? Number(textSizeOffset) : 0;
  const resolvedGraphConfig = resolveGraphConfig(graphConfig);
  const normalizedPermissibleUseMode = ['dedicated', 'upper', 'lower', 'both', 'none'].includes(permissibleUseMode)
    ? permissibleUseMode
    : 'both';
  const lineDefinitions = resolvedGraphConfig.supports_graph_overlays
    ? normalizedPermissibleUseMode === 'dedicated'
      ? FULL_CHART_LINE_DEFINITIONS
      : FULL_CHART_LINE_DEFINITIONS.filter((definition) => definition.key !== 'permissible_use')
    : [];
  const xAxisName = formatAxisLabel(
    resolvedGraphConfig.graph_x_axis_label,
    resolvedGraphConfig.graph_x_axis_unit
  );
  const yAxisName = formatAxisLabel(
    resolvedGraphConfig.graph_y_axis_label,
    resolvedGraphConfig.graph_y_axis_unit
  );
  const flowValues = [
    ...rpmPoints.map((point) => Number(point.airflow)),
    ...efficiencyPoints.map((point) => Number(point.airflow))
  ].filter((value) => !Number.isNaN(value) && value >= 0);
  const pressureValues = rpmPoints
    .map((point) => Number(point.pressure))
    .filter((value) => !Number.isNaN(value) && value >= 0);
  const rpmFlowValues = rpmPoints
    .map((point) => Number(point.airflow))
    .filter((value) => !Number.isNaN(value) && value >= 0);
  const rawFlowMax = flowValues.length ? Math.max(...flowValues) : 0;
  const rawRpmFlowMax = rpmFlowValues.length ? Math.max(...rpmFlowValues) : 0;
  const flowAxisMax =
    flowAxisMaxOverride ?? (rawFlowMax > 0 ? rawFlowMax * 1.05 : 100);
  const rawPressureMax = pressureValues.length ? Math.max(...pressureValues) : 0;
  const pressureAxisMax =
    pressureAxisMaxOverride ?? (rawPressureMax > 0 ? rawPressureMax * 1.05 : 100);
  const flowAxisTickInterval = getNiceAxisTickInterval(flowAxisMax);
  const pressureAxisTickInterval = getNiceAxisTickInterval(pressureAxisMax);
  const dedicatedPermissibleBoundaryData = buildSmoothedCurveSamples(efficiencyPoints
    .filter((point) => point.permissible_use != null)
    .map((point) => [Number(point.airflow ?? 0), Number(point.permissible_use)])
    .filter((point) => !Number.isNaN(point[0]) && !Number.isNaN(point[1]))
    .sort((a, b) => a[0] - b[0]));
  const upperEfficiencyBoundaryData = buildSmoothedCurveSamples(efficiencyPoints
    .filter((point) => point.efficiency_higher_end != null)
    .map((point) => [Number(point.airflow ?? 0), Number(point.efficiency_higher_end)])
    .filter((point) => !Number.isNaN(point[0]) && !Number.isNaN(point[1]))
    .sort((a, b) => a[0] - b[0]));
  const lowerEfficiencyBoundaryData = buildSmoothedCurveSamples(efficiencyPoints
    .filter((point) => point.efficiency_lower_end != null)
    .map((point) => [Number(point.airflow ?? 0), Number(point.efficiency_lower_end)])
    .filter((point) => !Number.isNaN(point[0]) && !Number.isNaN(point[1]))
    .sort((a, b) => a[0] - b[0]));
  let permissibleBoundaryData = [];
  let lowerPermissibleBoundaryData = [];
  if (normalizedPermissibleUseMode === 'dedicated') {
    permissibleBoundaryData = dedicatedPermissibleBoundaryData;
  } else if (normalizedPermissibleUseMode === 'upper') {
    permissibleBoundaryData = upperEfficiencyBoundaryData;
  } else if (normalizedPermissibleUseMode === 'lower') {
    lowerPermissibleBoundaryData = lowerEfficiencyBoundaryData;
  } else if (normalizedPermissibleUseMode === 'both') {
    if (upperEfficiencyBoundaryData.length && lowerEfficiencyBoundaryData.length) {
      permissibleBoundaryData = upperEfficiencyBoundaryData;
      lowerPermissibleBoundaryData = lowerEfficiencyBoundaryData;
    }
  }
  const bandGraphBackgroundColor =
    showRpmBandShading && resolvedGraphConfig.supports_band_graph_style
      ? normalizeOptionalColor(graphStyle?.band_graph_background_color)
      : null;
  const resolvedBandGraphBackgroundColor =
    adaptGraphBackgroundToTheme && bandGraphBackgroundColor && isDarkColor(chartTheme.background)
      ? invertHexColor(bandGraphBackgroundColor)
      : bandGraphBackgroundColor;
  const bandGraphLabelTextColor =
    showRpmBandShading && resolvedGraphConfig.supports_band_graph_style
      ? normalizeOptionalColor(graphStyle?.band_graph_label_text_color)
      : null;
  const bandGraphFadedOpacity =
    showRpmBandShading && resolvedGraphConfig.supports_band_graph_style
      ? normalizeOpacity(graphStyle?.band_graph_faded_opacity)
      : CHART_STYLE.rpmBandFadedOpacity;
  const permissibleLabelColor =
    resolvedGraphConfig.supports_band_graph_style
      ? normalizeOptionalColor(graphStyle?.band_graph_permissible_label_color) ??
        bandGraphLabelTextColor ??
        chartTheme.text
      : chartTheme.text;
  const rpmSeriesBundle = buildRpmSeries(
    rpmLines,
    rpmPoints,
    chartTheme,
    includeDragHandles,
    permissibleBoundaryData,
    lowerPermissibleBoundaryData,
    normalizedPermissibleUseMode,
    clipRpmAreaToPermissibleUse,
    showRpmBandShading && resolvedGraphConfig.supports_band_graph_style,
    rawRpmFlowMax || rawFlowMax,
    pressureAxisMax,
    bandGraphLabelTextColor,
    bandGraphFadedOpacity,
    resolvedGraphConfig,
    resolvedLabelTextScale,
    graphMode,
    colorRpmLinesByBand,
    showSeriesGraphLineLabels,
    showSeriesGraphLegend,
    resolvedTextSizeOffset
  );
  const chartFontFamily = chartTheme.fontFamily ?? 'sans-serif';
  const chartTitleFontSize = CHART_STYLE.titleFontSize - 6 + resolvedTextSizeOffset;

  return {
    animation: false,
    backgroundColor: resolvedBandGraphBackgroundColor ?? chartTheme.background,
    textStyle: {
      color: chartTheme.text,
      fontFamily: chartFontFamily
    },
    title: {
      text: title,
      left: 'center',
      width: 820,
      textStyle: {
        color: '#1565c0',
        fontSize: chartTitleFontSize,
        fontFamily: chartFontFamily,
        width: 820,
        overflow: 'break',
        lineHeight: chartTitleFontSize
      }
    },
    tooltip: tooltip ?? buildCursorTooltipOption(chartTheme, resolvedGraphConfig),
    graphic: [buildCursorPointGraphic(chartTheme, chartFontFamily, resolvedLabelTextScale)],
    grid: {
      left: '7%',
      right: showSeriesGraphLegend ? seriesGraphGridRight : '5%',
      top: '6%',
      bottom: '8%',
      z: -1
    },
    ...(showSeriesGraphLegend
      ? {
          graphic: [
            buildCursorPointGraphic(chartTheme, chartFontFamily, resolvedLabelTextScale),
            ...buildSeriesGraphLegendGraphics(
              rpmLines,
              resolvedGraphConfig,
              chartTheme,
              seriesGraphLegendX,
              resolvedTextSizeOffset
            )
          ]
        }
      : {}),
    xAxis: {
      type: 'value',
      axisPointer: {
        snap: false,
        lineStyle: {
          type: 'dashed',
          lineDash: [8, 8],
          color: chartTheme.grid,
          width: 2
        }
      },
      name: xAxisName,
      nameLocation: 'middle',
      nameGap: 32,
      nameTextStyle: {
        color: chartTheme.text,
        fontFamily: chartFontFamily,
        fontSize: AXIS_NAME_FONT_SIZE + resolvedTextSizeOffset,
        fontWeight: AXIS_NAME_FONT_WEIGHT
      },
      axisLabel: {
        color: chartTheme.text,
        fontFamily: chartFontFamily,
        fontSize: AXIS_LABEL_FONT_SIZE + resolvedTextSizeOffset,
        fontWeight: AXIS_LABEL_FONT_WEIGHT,
        show: true,
        formatter: buildAxisLabelFormatter(flowAxisMax, flowAxisTickInterval)
      },
      min: 0,
      max: flowAxisMax,
      splitLine: { lineStyle: { color: chartTheme.grid } }
    },
    yAxis: {
      type: 'value',
      axisPointer: {
        snap: false,
        lineStyle: {
          type: 'dashed',
          lineDash: [8, 8],
          color: chartTheme.grid,
          width: 2
        }
      },
      name: yAxisName,
      nameTextStyle: {
        color: chartTheme.text,
        fontFamily: chartFontFamily,
        fontSize: AXIS_NAME_FONT_SIZE + resolvedTextSizeOffset,
        fontWeight: AXIS_NAME_FONT_WEIGHT
      },
      axisLabel: {
        color: chartTheme.text,
        fontFamily: chartFontFamily,
        fontSize: AXIS_LABEL_FONT_SIZE + resolvedTextSizeOffset,
        fontWeight: AXIS_LABEL_FONT_WEIGHT,
        show: true,
        formatter: buildAxisLabelFormatter(pressureAxisMax, pressureAxisTickInterval)
      },
      min: 0,
      max: pressureAxisMax,
      splitLine: { lineStyle: { color: chartTheme.grid } }
    },
    series: [
      ...buildTargetPointSeries(targetPoint),
      ...rpmSeriesBundle.series,
      ...buildEfficiencyAndPermissibleSeries(
        efficiencyPoints,
        chartTheme,
        includeDragHandles,
        lineDefinitions,
        { permissibleLabelColor },
        resolvedLabelTextScale,
        permissibleLabelOffset,
        resolvedTextSizeOffset
      )
    ]
  };
}
