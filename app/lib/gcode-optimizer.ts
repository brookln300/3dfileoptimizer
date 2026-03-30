import { parseLine, GCodeCommand } from './gcode-parser';

export interface OptimizationResult {
  optimizedContent: string;
  originalSize: number;
  optimizedSize: number;
  savings: number;
  savingsPercent: number;
  changes: OptimizationChange[];
}

export interface OptimizationChange {
  type: string;
  description: string;
  linesAffected: number;
  bytesSaved: number;
}

export interface OptimizationOptions {
  removeComments: boolean;
  removeEmptyLines: boolean;
  removeDuplicateTemps: boolean;
  optimizeRetractions: boolean;
  removeRedundantFeedRates: boolean;
  truncateDecimals: number | null; // null = don't truncate
  removeM400Waits: boolean;
}

export const FREE_OPTIONS: OptimizationOptions = {
  removeComments: true,
  removeEmptyLines: true,
  removeDuplicateTemps: false,
  optimizeRetractions: false,
  removeRedundantFeedRates: false,
  truncateDecimals: null,
  removeM400Waits: false,
};

export const PRO_OPTIONS: OptimizationOptions = {
  removeComments: true,
  removeEmptyLines: true,
  removeDuplicateTemps: true,
  optimizeRetractions: true,
  removeRedundantFeedRates: true,
  truncateDecimals: 3,
  removeM400Waits: false,
};

export const PREMIUM_OPTIONS: OptimizationOptions = {
  removeComments: true,
  removeEmptyLines: true,
  removeDuplicateTemps: true,
  optimizeRetractions: true,
  removeRedundantFeedRates: true,
  truncateDecimals: 3,
  removeM400Waits: true,
};

export function optimizeGCode(
  content: string,
  options: OptimizationOptions
): OptimizationResult {
  const lines = content.split('\n');
  const originalSize = new Blob([content]).size;
  const changes: OptimizationChange[] = [];
  const outputLines: string[] = [];

  let commentsRemoved = 0;
  let emptyLinesRemoved = 0;
  let dupTempsRemoved = 0;
  let dupRetractsRemoved = 0;
  let dupFeedRatesRemoved = 0;
  let decimalsFixed = 0;
  let waitsRemoved = 0;

  let lastHotendTemp = -1;
  let lastBedTemp = -1;
  let lastFeedRate = -1;
  let lastRetractState = false; // false = primed, true = retracted

  for (let i = 0; i < lines.length; i++) {
    const cmd = parseLine(lines[i], i);

    // Remove empty lines
    if (options.removeEmptyLines && cmd.type === 'empty') {
      emptyLinesRemoved++;
      continue;
    }

    // Remove comments (but keep slicer config comments in first/last 20 lines)
    if (options.removeComments && cmd.type === 'comment') {
      const isHeaderFooter = i < 20 || i > lines.length - 20;
      const isImportant =
        cmd.comment?.includes('LAYER') ||
        cmd.comment?.includes('TYPE') ||
        cmd.comment?.includes('MESH') ||
        cmd.comment?.includes('generated') ||
        cmd.comment?.includes('slicer');
      if (!isHeaderFooter && !isImportant) {
        commentsRemoved++;
        continue;
      }
    }

    if (cmd.type !== 'command' || !cmd.code) {
      outputLines.push(lines[i]);
      continue;
    }

    // Remove duplicate temperature commands
    if (options.removeDuplicateTemps) {
      if ((cmd.code === 'M104' || cmd.code === 'M109') && cmd.params?.S !== undefined) {
        if (cmd.params.S === lastHotendTemp) {
          dupTempsRemoved++;
          continue;
        }
        lastHotendTemp = cmd.params.S;
      }
      if ((cmd.code === 'M140' || cmd.code === 'M190') && cmd.params?.S !== undefined) {
        if (cmd.params.S === lastBedTemp) {
          dupTempsRemoved++;
          continue;
        }
        lastBedTemp = cmd.params.S;
      }
    }

    // Remove redundant retractions
    if (options.optimizeRetractions && cmd.code === 'G1' && cmd.params) {
      const hasOnlyE =
        cmd.params.E !== undefined &&
        cmd.params.X === undefined &&
        cmd.params.Y === undefined &&
        cmd.params.Z === undefined;
      if (hasOnlyE) {
        const isRetract = cmd.params.F !== undefined && cmd.params.E < 0;
        const isPrime = cmd.params.F !== undefined && cmd.params.E > 0;
        if (isRetract && lastRetractState) {
          dupRetractsRemoved++;
          continue;
        }
        if (isPrime && !lastRetractState) {
          dupRetractsRemoved++;
          continue;
        }
        if (isRetract) lastRetractState = true;
        if (isPrime) lastRetractState = false;
      }
    }

    // Remove redundant feed rate changes
    if (options.removeRedundantFeedRates && cmd.code === 'G1' && cmd.params) {
      if (
        cmd.params.F !== undefined &&
        cmd.params.F === lastFeedRate &&
        cmd.params.X === undefined &&
        cmd.params.Y === undefined &&
        cmd.params.Z === undefined &&
        cmd.params.E === undefined
      ) {
        dupFeedRatesRemoved++;
        continue;
      }
      if (cmd.params.F !== undefined) {
        lastFeedRate = cmd.params.F;
      }
    }

    // Remove M400 wait commands
    if (options.removeM400Waits && cmd.code === 'M400') {
      waitsRemoved++;
      continue;
    }

    // Truncate decimal places
    if (options.truncateDecimals !== null && cmd.params) {
      let rebuilt = cmd.code;
      let didTruncate = false;
      const paramStr = lines[i].trim().replace(/;.*$/, '').replace(/^[GM]\d+\.?\d*\s*/, '');
      const paramMatches = paramStr.matchAll(/([A-Z])(-?\d+\.?\d*)/gi);
      for (const m of paramMatches) {
        const val = parseFloat(m[2]);
        const truncated = parseFloat(val.toFixed(options.truncateDecimals));
        if (truncated !== val) didTruncate = true;
        rebuilt += ` ${m[1].toUpperCase()}${truncated}`;
      }
      if (cmd.comment) rebuilt += ` ${cmd.comment}`;
      if (didTruncate) {
        decimalsFixed++;
        outputLines.push(rebuilt);
        continue;
      }
    }

    outputLines.push(lines[i]);
  }

  // Build changes report
  if (commentsRemoved > 0) {
    changes.push({
      type: 'comments',
      description: 'Removed non-essential comments',
      linesAffected: commentsRemoved,
      bytesSaved: 0,
    });
  }
  if (emptyLinesRemoved > 0) {
    changes.push({
      type: 'empty_lines',
      description: 'Removed empty lines',
      linesAffected: emptyLinesRemoved,
      bytesSaved: 0,
    });
  }
  if (dupTempsRemoved > 0) {
    changes.push({
      type: 'dup_temps',
      description: 'Removed duplicate temperature commands',
      linesAffected: dupTempsRemoved,
      bytesSaved: 0,
    });
  }
  if (dupRetractsRemoved > 0) {
    changes.push({
      type: 'dup_retracts',
      description: 'Removed redundant retraction/prime commands',
      linesAffected: dupRetractsRemoved,
      bytesSaved: 0,
    });
  }
  if (dupFeedRatesRemoved > 0) {
    changes.push({
      type: 'dup_feedrates',
      description: 'Removed redundant feed rate commands',
      linesAffected: dupFeedRatesRemoved,
      bytesSaved: 0,
    });
  }
  if (decimalsFixed > 0) {
    changes.push({
      type: 'decimals',
      description: `Truncated coordinates to ${options.truncateDecimals} decimal places`,
      linesAffected: decimalsFixed,
      bytesSaved: 0,
    });
  }
  if (waitsRemoved > 0) {
    changes.push({
      type: 'waits',
      description: 'Removed M400 wait commands',
      linesAffected: waitsRemoved,
      bytesSaved: 0,
    });
  }

  const optimizedContent = outputLines.join('\n');
  const optimizedSize = new Blob([optimizedContent]).size;

  // Calculate bytes saved per change proportionally
  const totalLinesRemoved = changes.reduce((sum, c) => sum + c.linesAffected, 0);
  const totalBytesSaved = originalSize - optimizedSize;
  for (const change of changes) {
    change.bytesSaved = totalLinesRemoved > 0
      ? Math.round((change.linesAffected / totalLinesRemoved) * totalBytesSaved)
      : 0;
  }

  return {
    optimizedContent,
    originalSize,
    optimizedSize,
    savings: totalBytesSaved,
    savingsPercent: totalBytesSaved > 0 ? (totalBytesSaved / originalSize) * 100 : 0,
    changes,
  };
}
