'use client';

import { OptimizationResult } from '@/app/lib/gcode-optimizer';
import { Tier } from '@/app/lib/tiers';

interface Props {
  result: OptimizationResult;
  tier: Tier;
  onDownload: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(2)} MB`;
}

export default function OptimizationPanel({ result, tier, onDownload }: Props) {
  const canDownload = tier !== 'free';

  return (
    <div className="w-full bg-white rounded-xl border border-gray-200 p-6">
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-lg font-bold text-gray-900">Optimization Results</h3>
        {canDownload ? (
          <button
            onClick={onDownload}
            className="px-4 py-2 bg-brand-600 text-white rounded-lg hover:bg-brand-700 transition-colors text-sm font-medium"
          >
            Download Optimized File
          </button>
        ) : (
          <span className="text-xs text-gray-400 bg-gray-100 px-3 py-1 rounded-full">
            Upgrade to download
          </span>
        )}
      </div>

      {/* Size comparison bar */}
      <div className="mb-6">
        <div className="flex justify-between text-sm mb-2">
          <span className="text-gray-500">Original: {formatBytes(result.originalSize)}</span>
          <span className="text-green-600 font-medium">
            Optimized: {formatBytes(result.optimizedSize)} (-{result.savingsPercent.toFixed(1)}%)
          </span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-3 overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-brand-500 to-green-500 rounded-full transition-all duration-500"
            style={{ width: `${100 - result.savingsPercent}%` }}
          />
        </div>
        <p className="text-xs text-gray-400 mt-1">
          Saved {formatBytes(result.savings)}
        </p>
      </div>

      {/* Changes breakdown */}
      {result.changes.length > 0 ? (
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-gray-700">Changes Applied</h4>
          {result.changes.map((change, i) => (
            <div key={i} className="flex items-center justify-between py-2 border-b border-gray-100 last:border-0">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-green-500" />
                <span className="text-sm text-gray-700">{change.description}</span>
              </div>
              <div className="text-right">
                <span className="text-sm text-gray-500">{change.linesAffected} lines</span>
                {change.bytesSaved > 0 && (
                  <span className="text-xs text-green-600 ml-2">-{formatBytes(change.bytesSaved)}</span>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-gray-500">No optimizations needed — your file is already clean.</p>
      )}

      {tier === 'free' && (
        <div className="mt-6 p-4 bg-brand-50 rounded-lg border border-brand-200">
          <p className="text-sm text-brand-800">
            <span className="font-semibold">Upgrade to Pro</span> for full optimization:
            duplicate temp removal, retraction cleanup, feed rate dedup, and decimal truncation.
          </p>
        </div>
      )}
    </div>
  );
}
