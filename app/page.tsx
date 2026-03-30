'use client';

import { useState, useCallback } from 'react';
import FileUploader from '@/components/FileUploader';
import AnalysisResults from '@/components/AnalysisResults';
import OptimizationPanel from '@/components/OptimizationPanel';
import PricingSection from '@/components/PricingSection';
import { analyzeGCode, GCodeStats } from '@/app/lib/gcode-parser';
import { optimizeGCode, OptimizationResult, FREE_OPTIONS, PRO_OPTIONS, PREMIUM_OPTIONS } from '@/app/lib/gcode-optimizer';
import { analyzeSTL, analyzeOBJ, STLStats, OBJStats } from '@/app/lib/file-analyzer';
import { Tier, TIERS } from '@/app/lib/tiers';

type FileType = 'gcode' | 'stl' | 'obj' | 'unknown';

function getFileType(name: string): FileType {
  const ext = name.split('.').pop()?.toLowerCase();
  if (ext === 'gcode' || ext === 'gc' || ext === 'gco') return 'gcode';
  if (ext === 'stl') return 'stl';
  if (ext === 'obj') return 'obj';
  return 'unknown';
}

export default function Home() {
  const [tier] = useState<Tier>('free');
  const [isProcessing, setIsProcessing] = useState(false);
  const [fileName, setFileName] = useState('');
  const [fileType, setFileType] = useState<FileType>('unknown');
  const [gcodeStats, setGcodeStats] = useState<GCodeStats | undefined>();
  const [stlStats, setStlStats] = useState<STLStats | undefined>();
  const [objStats, setObjStats] = useState<OBJStats | undefined>();
  const [optimizationResult, setOptimizationResult] = useState<OptimizationResult | undefined>();
  const [rawContent, setRawContent] = useState<string>('');
  const [error, setError] = useState<string>('');

  const handleFileSelect = useCallback(async (file: File) => {
    setIsProcessing(true);
    setError('');
    setGcodeStats(undefined);
    setStlStats(undefined);
    setObjStats(undefined);
    setOptimizationResult(undefined);

    try {
      const type = getFileType(file.name);
      setFileName(file.name);
      setFileType(type);

      if (type === 'gcode') {
        const text = await file.text();
        setRawContent(text);
        const stats = analyzeGCode(text, file.size);
        setGcodeStats(stats);

        // Run optimization
        const options = tier === 'premium' ? PREMIUM_OPTIONS
          : tier === 'pro' ? PRO_OPTIONS
          : FREE_OPTIONS;
        const result = optimizeGCode(text, options);
        setOptimizationResult(result);
      } else if (type === 'stl') {
        const buffer = await file.arrayBuffer();
        const stats = analyzeSTL(buffer);
        setStlStats(stats);
      } else if (type === 'obj') {
        const text = await file.text();
        const stats = analyzeOBJ(text, file.size);
        setObjStats(stats);
      } else {
        setError('Unsupported file format. Please upload .gcode, .stl, or .obj files.');
      }
    } catch (err) {
      setError(`Error processing file: ${err instanceof Error ? err.message : 'Unknown error'}`);
    } finally {
      setIsProcessing(false);
    }
  }, [tier]);

  const handleDownload = useCallback(() => {
    if (!optimizationResult) return;
    const blob = new Blob([optimizationResult.optimizedContent], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = fileName.replace(/\.[^.]+$/, '_optimized.gcode');
    a.click();
    URL.revokeObjectURL(url);
  }, [optimizationResult, fileName]);

  return (
    <div className="min-h-screen">
      {/* Header */}
      <header className="border-b border-gray-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-brand-600 flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M4 7v10c0 2 1 3 3 3h10c2 0 3-1 3-3V7c0-2-1-3-3-3H7C5 4 4 5 4 7z" />
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                  d="M9 12h6M12 9v6" />
              </svg>
            </div>
            <div>
              <h1 className="text-lg font-bold text-gray-900">3D File Optimizer</h1>
              <p className="text-xs text-gray-400">by flip-ly.net</p>
            </div>
          </div>
          <nav className="flex items-center gap-4">
            <a href="#upload" className="text-sm text-gray-600 hover:text-gray-900">Upload</a>
            <a href="#pricing" className="text-sm text-gray-600 hover:text-gray-900">Pricing</a>
          </nav>
        </div>
      </header>

      {/* Hero */}
      <section className="bg-white border-b border-gray-100">
        <div className="max-w-4xl mx-auto px-4 py-16 text-center">
          <h2 className="text-4xl font-extrabold text-gray-900 tracking-tight">
            Optimize Your 3D Print Files
          </h2>
          <p className="mt-4 text-lg text-gray-500 max-w-2xl mx-auto">
            Analyze G-code, STL, and OBJ files instantly. Remove bloat, cut print time,
            and get detailed stats — all in your browser. No signup required.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3 text-sm">
            <span className="px-3 py-1 bg-gray-100 rounded-full text-gray-600">G-code Analysis</span>
            <span className="px-3 py-1 bg-gray-100 rounded-full text-gray-600">File Size Reduction</span>
            <span className="px-3 py-1 bg-gray-100 rounded-full text-gray-600">STL Inspection</span>
            <span className="px-3 py-1 bg-gray-100 rounded-full text-gray-600">OBJ Stats</span>
            <span className="px-3 py-1 bg-gray-100 rounded-full text-gray-600">Slicer Detection</span>
            <span className="px-3 py-1 bg-gray-100 rounded-full text-gray-600">Print Time Estimate</span>
          </div>
        </div>
      </section>

      {/* Upload + Results */}
      <section id="upload" className="max-w-4xl mx-auto px-4 py-12">
        <FileUploader
          onFileSelect={handleFileSelect}
          isProcessing={isProcessing}
          maxSizeMB={TIERS[tier].maxFileSizeMB}
        />

        {error && (
          <div className="mt-4 p-4 bg-red-50 border border-red-200 rounded-lg text-red-700 text-sm">
            {error}
          </div>
        )}

        {(gcodeStats || stlStats || objStats) && (
          <div className="mt-8 space-y-6">
            <AnalysisResults
              fileName={fileName}
              fileType={fileType}
              gcodeStats={gcodeStats}
              stlStats={stlStats}
              objStats={objStats}
            />

            {optimizationResult && (
              <OptimizationPanel
                result={optimizationResult}
                tier={tier}
                onDownload={handleDownload}
              />
            )}
          </div>
        )}
      </section>

      {/* How it works */}
      <section className="bg-white border-y border-gray-100">
        <div className="max-w-4xl mx-auto px-4 py-16">
          <h2 className="text-2xl font-bold text-gray-900 text-center mb-10">How It Works</h2>
          <div className="grid md:grid-cols-3 gap-8">
            {[
              {
                step: '1',
                title: 'Upload Your File',
                desc: 'Drag and drop your .gcode, .stl, or .obj file. Everything processes in your browser — your files never leave your machine.',
              },
              {
                step: '2',
                title: 'Get Instant Analysis',
                desc: 'See layer count, print time, filament usage, dimensions, retraction stats, temperature settings, and more.',
              },
              {
                step: '3',
                title: 'Download Optimized',
                desc: 'G-code files are optimized automatically — comments stripped, redundant commands removed, file size reduced.',
              },
            ].map((item) => (
              <div key={item.step} className="text-center">
                <div className="w-10 h-10 rounded-full bg-brand-100 text-brand-700 font-bold text-lg flex items-center justify-center mx-auto mb-4">
                  {item.step}
                </div>
                <h3 className="font-semibold text-gray-900 mb-2">{item.title}</h3>
                <p className="text-sm text-gray-500">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section className="max-w-6xl mx-auto px-4">
        <PricingSection currentTier={tier} />
      </section>

      {/* Supported formats */}
      <section className="bg-white border-t border-gray-100">
        <div className="max-w-4xl mx-auto px-4 py-16">
          <h2 className="text-2xl font-bold text-gray-900 text-center mb-8">Supported Formats</h2>
          <div className="grid sm:grid-cols-3 gap-6">
            <div className="border border-gray-200 rounded-xl p-5">
              <h3 className="font-bold text-gray-900 mb-2">.gcode</h3>
              <p className="text-sm text-gray-500">
                Full analysis + optimization. Works with Cura, PrusaSlicer, OrcaSlicer, Bambu Studio,
                Simplify3D, SuperSlicer, and more.
              </p>
            </div>
            <div className="border border-gray-200 rounded-xl p-5">
              <h3 className="font-bold text-gray-900 mb-2">.stl</h3>
              <p className="text-sm text-gray-500">
                Binary and ASCII format support. Triangle/vertex count, dimensions,
                watertight check, and format detection.
              </p>
            </div>
            <div className="border border-gray-200 rounded-xl p-5">
              <h3 className="font-bold text-gray-900 mb-2">.obj</h3>
              <p className="text-sm text-gray-500">
                Vertex, face, normal, and UV coordinate counts. Group detection,
                material file references, and file stats.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-gray-200 bg-white">
        <div className="max-w-6xl mx-auto px-4 py-8 text-center">
          <p className="text-sm text-gray-400">
            3D File Optimizer by flip-ly.net — Your files are processed locally and never uploaded to a server.
          </p>
        </div>
      </footer>
    </div>
  );
}
