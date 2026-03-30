export interface GCodeStats {
  totalLines: number;
  commandLines: number;
  commentLines: number;
  emptyLines: number;
  layerCount: number;
  estimatedPrintTimeMin: number;
  filamentUsedMm: number;
  filamentUsedG: number;
  bedTemp: number | null;
  hotendTemp: number | null;
  maxX: number;
  maxY: number;
  maxZ: number;
  minX: number;
  minY: number;
  minZ: number;
  travelDistanceMm: number;
  printDistanceMm: number;
  retractCount: number;
  feedRates: number[];
  slicer: string | null;
  fileSize: number;
}

export interface GCodeCommand {
  raw: string;
  type: 'command' | 'comment' | 'empty';
  code?: string;
  params?: Record<string, number>;
  comment?: string;
  lineNumber: number;
}

export function parseLine(line: string, lineNumber: number): GCodeCommand {
  const trimmed = line.trim();

  if (!trimmed) {
    return { raw: line, type: 'empty', lineNumber };
  }

  if (trimmed.startsWith(';') || trimmed.startsWith('//')) {
    return { raw: line, type: 'comment', comment: trimmed, lineNumber };
  }

  const commentIdx = trimmed.indexOf(';');
  const commandPart = commentIdx >= 0 ? trimmed.slice(0, commentIdx).trim() : trimmed;
  const commentPart = commentIdx >= 0 ? trimmed.slice(commentIdx) : undefined;

  const match = commandPart.match(/^([GM]\d+\.?\d*)/i);
  if (!match) {
    return { raw: line, type: 'comment', comment: trimmed, lineNumber };
  }

  const code = match[1].toUpperCase();
  const paramStr = commandPart.slice(match[0].length).trim();
  const params: Record<string, number> = {};

  const paramMatches = paramStr.matchAll(/([A-Z])(-?\d+\.?\d*)/gi);
  for (const m of paramMatches) {
    params[m[1].toUpperCase()] = parseFloat(m[2]);
  }

  return {
    raw: line,
    type: 'command',
    code,
    params,
    comment: commentPart,
    lineNumber,
  };
}

export function analyzeGCode(content: string, fileSize: number): GCodeStats {
  const lines = content.split('\n');
  const stats: GCodeStats = {
    totalLines: lines.length,
    commandLines: 0,
    commentLines: 0,
    emptyLines: 0,
    layerCount: 0,
    estimatedPrintTimeMin: 0,
    filamentUsedMm: 0,
    filamentUsedG: 0,
    bedTemp: null,
    hotendTemp: null,
    maxX: -Infinity,
    maxY: -Infinity,
    maxZ: -Infinity,
    minX: Infinity,
    minY: Infinity,
    minZ: Infinity,
    travelDistanceMm: 0,
    printDistanceMm: 0,
    retractCount: 0,
    feedRates: [],
    slicer: null,
    fileSize,
  };

  let currentX = 0, currentY = 0, currentZ = 0;
  let currentE = 0;
  let currentFeedRate = 0;
  let lastZ = -1;
  let totalTime = 0;
  const feedRateSet = new Set<number>();

  // Detect slicer from first 50 lines
  for (let i = 0; i < Math.min(50, lines.length); i++) {
    const line = lines[i].toLowerCase();
    if (line.includes('cura')) { stats.slicer = 'Cura'; break; }
    if (line.includes('prusaslicer')) { stats.slicer = 'PrusaSlicer'; break; }
    if (line.includes('slic3r')) { stats.slicer = 'Slic3r'; break; }
    if (line.includes('simplify3d')) { stats.slicer = 'Simplify3D'; break; }
    if (line.includes('bambu')) { stats.slicer = 'Bambu Studio'; break; }
    if (line.includes('orcaslicer')) { stats.slicer = 'OrcaSlicer'; break; }
    if (line.includes('ideamaker')) { stats.slicer = 'IdeaMaker'; break; }
    if (line.includes('superslicer')) { stats.slicer = 'SuperSlicer'; break; }
  }

  for (let i = 0; i < lines.length; i++) {
    const cmd = parseLine(lines[i], i);

    if (cmd.type === 'empty') { stats.emptyLines++; continue; }
    if (cmd.type === 'comment') { stats.commentLines++; continue; }
    stats.commandLines++;

    if (!cmd.code || !cmd.params) continue;

    // Movement commands
    if (cmd.code === 'G0' || cmd.code === 'G1') {
      const newX = cmd.params.X ?? currentX;
      const newY = cmd.params.Y ?? currentY;
      const newZ = cmd.params.Z ?? currentZ;
      const newE = cmd.params.E ?? currentE;
      const feedRate = cmd.params.F ?? currentFeedRate;

      if (cmd.params.F) {
        currentFeedRate = feedRate;
        feedRateSet.add(feedRate);
      }

      const dx = newX - currentX;
      const dy = newY - currentY;
      const dz = newZ - currentZ;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);

      const isExtrusion = newE > currentE;
      if (isExtrusion) {
        stats.printDistanceMm += dist;
      } else {
        stats.travelDistanceMm += dist;
      }

      // Time estimate
      if (dist > 0 && currentFeedRate > 0) {
        totalTime += dist / currentFeedRate; // minutes
      }

      // Track bounds (only for extrusion moves)
      if (isExtrusion) {
        if (newX < stats.minX) stats.minX = newX;
        if (newX > stats.maxX) stats.maxX = newX;
        if (newY < stats.minY) stats.minY = newY;
        if (newY > stats.maxY) stats.maxY = newY;
        if (newZ < stats.minZ) stats.minZ = newZ;
        if (newZ > stats.maxZ) stats.maxZ = newZ;
      }

      // Layer detection
      if (newZ !== lastZ && newZ > lastZ) {
        stats.layerCount++;
        lastZ = newZ;
      }

      // Filament tracking
      if (newE > currentE) {
        stats.filamentUsedMm += newE - currentE;
      }

      // Retraction detection
      if (newE < currentE) {
        stats.retractCount++;
      }

      currentX = newX;
      currentY = newY;
      currentZ = newZ;
      currentE = newE;
    }

    // Temperature commands
    if (cmd.code === 'M104' || cmd.code === 'M109') {
      if (cmd.params.S) stats.hotendTemp = cmd.params.S;
    }
    if (cmd.code === 'M140' || cmd.code === 'M190') {
      if (cmd.params.S) stats.bedTemp = cmd.params.S;
    }
  }

  stats.estimatedPrintTimeMin = totalTime;
  stats.filamentUsedG = stats.filamentUsedMm * 0.00325; // ~PLA density estimate
  stats.feedRates = Array.from(feedRateSet).sort((a, b) => a - b);

  // Fix infinity values
  if (stats.minX === Infinity) stats.minX = 0;
  if (stats.minY === Infinity) stats.minY = 0;
  if (stats.minZ === Infinity) stats.minZ = 0;
  if (stats.maxX === -Infinity) stats.maxX = 0;
  if (stats.maxY === -Infinity) stats.maxY = 0;
  if (stats.maxZ === -Infinity) stats.maxZ = 0;

  return stats;
}
