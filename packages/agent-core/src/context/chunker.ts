/**
 * Code File Chunker for Context Retrieval.
 *
 * Slices source files into manageable chunks with line number metadata.
 */

export interface CodeChunk {
  filePath: string;
  startLine: number;
  endLine: number;
  content: string;
}

export interface ChunkOptions {
  maxChunkLines?: number;
  overlapLines?: number;
}

export class CodeChunker {
  private maxChunkLines: number;
  private overlapLines: number;

  constructor(options?: ChunkOptions) {
    this.maxChunkLines = options?.maxChunkLines ?? 80;
    this.overlapLines = options?.overlapLines ?? 15;
  }

  /**
   * Chunk file content into overlapping line ranges
   */
  chunkFile(filePath: string, fileContent: string): CodeChunk[] {
    const lines = fileContent.split(/\r?\n/);
    if (lines.length <= this.maxChunkLines) {
      return [
        {
          filePath,
          startLine: 1,
          endLine: lines.length,
          content: fileContent,
        },
      ];
    }

    const chunks: CodeChunk[] = [];
    let start = 0;

    while (start < lines.length) {
      const end = Math.min(start + this.maxChunkLines, lines.length);
      const chunkLines = lines.slice(start, end);

      chunks.push({
        filePath,
        startLine: start + 1,
        endLine: end,
        content: chunkLines.join('\n'),
      });

      if (end >= lines.length) break;
      start += this.maxChunkLines - this.overlapLines;
    }

    return chunks;
  }
}
