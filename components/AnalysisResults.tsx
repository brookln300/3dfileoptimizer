'use client';

import { GCodeStats } from '@/app/lib/gcode-parser';
import { STLStats, OBJStats } from '@/app/lib/file-analyzer';

interface Props {
  fileName: string;
  fileType: string;
  gcodeStats?: GCodeStats;
  stlStats?: STLStats;
  objStats?: OBJStats;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(2)} MB`;
}

function formatTime(minutes: number): string {
  if (minutes < 1) return `${Math.round(minutes * 60)}s`;
  if (minutes < 60) return `${Math.round(minutes)}m`;
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  return `${h}h ${m}m`;
}

function StatCard({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="bg-white rounded-lg border border-gray-200 p-4">
      <p className="text-xs text-gray-500 uppercase tracking-wide">{label}</p>
      <p className="text-xl font-bold text-gray-900 mt-1">{value}</p>
      {sub && <p className="text-xs text-gray-400 mt-1">{sub}</p>}
    </div>
  );
}

export default function AnalysisResults({ fileName, fileType, gcodeStats, stlStats, objStats }: Props) {
  return (
    <div className="w-full">
      <div className="flex items-center gap-3 mb-4">
        <div className="w-10 h-10 rounded-lg bg-brand-100 flex items-center justify-center">
          <span className="text-brand-700 font-bold text-sm">{fileType.toUpperCase()}</span>
        </div>
        <div>
          <h3 className="font-semibold text-gray-900">{fileName}</h3>
          <p className="text-sm text-gray-500">
            {gcodeStats && formatBytes(gcodeStats.fileSize)}
            {stlStats && formatBytes(stlStats.fileSize)}
            {objStats && formatBytes(objStats.fileSize)}
          </p>
        </div>
      </div>

      {gcodeStats && (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            <StatCard label="Layers" value={gcodeStats.layerCount.toLocaleString()} />
            <StatCard
              label="Est. Print Time"
              value={formatTime(gcodeStats.estimatedPrintTimeMin)}
            />
            <StatCard
              label="Filament"
              value={`${(gcodeStats.filamentUsedMm / 1000).toFixed(2)}m`}
              sub={`~${gcodeStats.filamentUsedG.toFixed(1)}g`}
            />
            <StatCard label="Retractions" value={gcodeStats.retractCount.toLocaleString()} />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            <StatCard
              label="Print Volume"
              value={`${(gcodeStats.maxX - gcodeStats.minX).toFixed(1)} x ${(gcodeStats.maxY - gcodeStats.minY).toFixed(1)} x ${(gcodeStats.maxZ - gcodeStats.minZ).toFixed(1)}`}
              sub="mm (W x D x H)"
            />
            <StatCard
              label="Travel Distance"
              value={`${(gcodeStats.travelDistanceMm / 1000).toFixed(2)}m`}
            />
            <StatCard
              label="Hotend / Bed"
              value={`${gcodeStats.hotendTemp ?? '?'}° / ${gcodeStats.bedTemp ?? '?'}°`}
            />
            <StatCard
              label="Lines"
              value={gcodeStats.totalLines.toLocaleString()}
              sub={`${gcodeStats.commandLines.toLocaleString()} commands, ${gcodeStats.commentLines.toLocaleString()} comments`}
            />
          </div>
          {gcodeStats.slicer && (
            <p className="text-sm text-gray-500">
              Slicer detected: <span className="font-medium text-gray-700">{gcodeStats.slicer}</span>
            </p>
          )}
        </>
      )}

      {stlStats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatCard label="Format" value={stlStats.format.toUpperCase()} />
          <StatCard label="Triangles" value={stlStats.triangleCount.toLocaleString()} />
          <StatCard label="Vertices" value={stlStats.vertexCount.toLocaleString()} />
          <StatCard
            label="Dimensions"
            value={`${stlStats.estimatedDimensions.width} x ${stlStats.estimatedDimensions.depth} x ${stlStats.estimatedDimensions.height}`}
            sub="mm (W x D x H)"
          />
          <StatCard
            label="Watertight"
            value={stlStats.isWatertight === 'likely' ? 'Yes' : stlStats.isWatertight === 'unlikely' ? 'No' : 'Unknown'}
          />
        </div>
      )}

      {objStats && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <StatCard label="Vertices" value={objStats.vertexCount.toLocaleString()} />
          <StatCard label="Faces" value={objStats.faceCount.toLocaleString()} />
          <StatCard label="Normals" value={objStats.normalCount.toLocaleString()} />
          <StatCard label="UV Coords" value={objStats.uvCount.toLocaleString()} />
          <StatCard label="Groups" value={objStats.groupCount.toLocaleString()} />
          {objStats.materialFiles.length > 0 && (
            <StatCard label="Materials" value={objStats.materialFiles.join(', ')} />
          )}
        </div>
      )}
    </div>
  );
}
