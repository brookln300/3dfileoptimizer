'use client';

import { useCallback } from 'react';
import { useDropzone } from 'react-dropzone';

interface Props {
  onFileSelect: (file: File) => void;
  isProcessing: boolean;
  maxSizeMB: number;
}

const ACCEPTED_EXTENSIONS: Record<string, string[]> = {
  'application/octet-stream': ['.gcode', '.gc', '.gco', '.stl', '.obj', '.3mf'],
  'text/plain': ['.gcode', '.gc', '.gco', '.obj'],
  'model/stl': ['.stl'],
  'model/obj': ['.obj'],
};

export default function FileUploader({ onFileSelect, isProcessing, maxSizeMB }: Props) {
  const onDrop = useCallback(
    (acceptedFiles: File[]) => {
      if (acceptedFiles.length > 0) {
        onFileSelect(acceptedFiles[0]);
      }
    },
    [onFileSelect]
  );

  const { getRootProps, getInputProps, isDragActive, fileRejections } = useDropzone({
    onDrop,
    maxFiles: 1,
    maxSize: maxSizeMB * 1024 * 1024,
    accept: ACCEPTED_EXTENSIONS,
    disabled: isProcessing,
  });

  return (
    <div className="w-full">
      <div
        {...getRootProps()}
        className={`
          border-2 border-dashed rounded-xl p-12 text-center cursor-pointer transition-all duration-200
          ${isDragActive
            ? 'border-brand-500 bg-brand-50'
            : 'border-gray-300 hover:border-brand-400 hover:bg-gray-50'
          }
          ${isProcessing ? 'opacity-50 cursor-not-allowed' : ''}
        `}
      >
        <input {...getInputProps()} />
        <div className="flex flex-col items-center gap-3">
          <svg className="w-12 h-12 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
              d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
          </svg>
          {isProcessing ? (
            <p className="text-gray-500">Processing...</p>
          ) : isDragActive ? (
            <p className="text-brand-600 font-medium">Drop your file here</p>
          ) : (
            <>
              <p className="text-gray-600">
                <span className="font-medium text-brand-600">Click to upload</span> or drag and drop
              </p>
              <p className="text-sm text-gray-400">
                .gcode, .stl, .obj, .3mf — Max {maxSizeMB}MB
              </p>
            </>
          )}
        </div>
      </div>
      {fileRejections.length > 0 && (
        <p className="mt-2 text-sm text-red-500">
          {fileRejections[0].errors[0]?.message || 'File rejected. Check size and format.'}
        </p>
      )}
    </div>
  );
}
