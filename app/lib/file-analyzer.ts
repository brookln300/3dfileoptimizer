export interface STLStats {
  format: 'ascii' | 'binary';
  triangleCount: number;
  vertexCount: number;
  fileSize: number;
  estimatedDimensions: {
    width: number;
    height: number;
    depth: number;
  };
  isWatertight: 'likely' | 'unlikely' | 'unknown';
}

export interface OBJStats {
  vertexCount: number;
  faceCount: number;
  normalCount: number;
  uvCount: number;
  materialFiles: string[];
  groupCount: number;
  fileSize: number;
}

export function analyzeSTL(buffer: ArrayBuffer): STLStats {
  const bytes = new Uint8Array(buffer);
  const fileSize = buffer.byteLength;

  // Check if ASCII or binary
  const header = new TextDecoder().decode(bytes.slice(0, 80));
  const isAscii = header.trimStart().startsWith('solid') && fileSize < 50_000_000;

  if (isAscii) {
    return analyzeAsciiSTL(new TextDecoder().decode(bytes), fileSize);
  }
  return analyzeBinarySTL(buffer, fileSize);
}

function analyzeBinarySTL(buffer: ArrayBuffer, fileSize: number): STLStats {
  const view = new DataView(buffer);
  const triangleCount = view.getUint32(80, true);

  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  const edgeSet = new Set<string>();
  let boundaryEdges = 0;

  for (let i = 0; i < triangleCount && i < 100000; i++) {
    const offset = 84 + i * 50;
    // Skip normal (12 bytes), read 3 vertices (36 bytes)
    const vertices: [number, number, number][] = [];
    for (let v = 0; v < 3; v++) {
      const vOffset = offset + 12 + v * 12;
      const x = view.getFloat32(vOffset, true);
      const y = view.getFloat32(vOffset + 4, true);
      const z = view.getFloat32(vOffset + 8, true);
      vertices.push([x, y, z]);

      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }

    // Check watertightness via edge counting (sample first 10k triangles)
    if (i < 10000) {
      for (let e = 0; e < 3; e++) {
        const v1 = vertices[e];
        const v2 = vertices[(e + 1) % 3];
        const edgeKey = [v1, v2].sort().map(v => v.map(n => n.toFixed(4)).join(',')).join('|');
        if (edgeSet.has(edgeKey)) {
          edgeSet.delete(edgeKey);
        } else {
          edgeSet.add(edgeKey);
        }
      }
    }
  }

  boundaryEdges = edgeSet.size;

  return {
    format: 'binary',
    triangleCount,
    vertexCount: triangleCount * 3,
    fileSize,
    estimatedDimensions: {
      width: maxX === -Infinity ? 0 : +(maxX - minX).toFixed(2),
      height: maxZ === -Infinity ? 0 : +(maxZ - minZ).toFixed(2),
      depth: maxY === -Infinity ? 0 : +(maxY - minY).toFixed(2),
    },
    isWatertight: triangleCount > 10000
      ? 'unknown'
      : boundaryEdges === 0
        ? 'likely'
        : 'unlikely',
  };
}

function analyzeAsciiSTL(content: string, fileSize: number): STLStats {
  const facetMatches = content.match(/facet normal/gi);
  const triangleCount = facetMatches?.length ?? 0;

  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

  const vertexRegex = /vertex\s+(-?\d+\.?\d*(?:[eE][+-]?\d+)?)\s+(-?\d+\.?\d*(?:[eE][+-]?\d+)?)\s+(-?\d+\.?\d*(?:[eE][+-]?\d+)?)/gi;
  let match;
  let vertexCount = 0;
  while ((match = vertexRegex.exec(content)) !== null) {
    vertexCount++;
    const x = parseFloat(match[1]);
    const y = parseFloat(match[2]);
    const z = parseFloat(match[3]);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }

  return {
    format: 'ascii',
    triangleCount,
    vertexCount,
    fileSize,
    estimatedDimensions: {
      width: maxX === -Infinity ? 0 : +(maxX - minX).toFixed(2),
      height: maxZ === -Infinity ? 0 : +(maxZ - minZ).toFixed(2),
      depth: maxY === -Infinity ? 0 : +(maxY - minY).toFixed(2),
    },
    isWatertight: 'unknown',
  };
}

export function analyzeOBJ(content: string, fileSize: number): OBJStats {
  const lines = content.split('\n');
  let vertexCount = 0;
  let faceCount = 0;
  let normalCount = 0;
  let uvCount = 0;
  let groupCount = 0;
  const materialFiles: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('v ')) vertexCount++;
    else if (trimmed.startsWith('f ')) faceCount++;
    else if (trimmed.startsWith('vn ')) normalCount++;
    else if (trimmed.startsWith('vt ')) uvCount++;
    else if (trimmed.startsWith('g ') || trimmed.startsWith('o ')) groupCount++;
    else if (trimmed.startsWith('mtllib ')) {
      materialFiles.push(trimmed.slice(7).trim());
    }
  }

  return { vertexCount, faceCount, normalCount, uvCount, materialFiles, groupCount, fileSize };
}
