// Media loader utility
// Handles loading and displaying embedded images in card content

import { invoke } from "@tauri-apps/api/core";
import type { Media } from "../types";

// Cache for loaded media to avoid repeated fetches
const mediaCache = new Map<string, string>();

/**
 * Get media data URL from filename
 * Returns a data URL for the media or null if not found
 */
export async function getMediaDataUrl(filename: string): Promise<string | null> {
  // Check cache first
  if (mediaCache.has(filename)) {
    return mediaCache.get(filename) ?? null;
  }

  try {
    // Get media metadata
    const media = await invoke<Media | null>("get_media", { filename });
    if (!media) {
      return null;
    }

    // Get media data
    const data = await invoke<number[] | null>("get_media_data", { id: media.id });
    if (!data) {
      return null;
    }

    // Convert to Uint8Array and then to base64
    const uint8Array = new Uint8Array(data);
    const base64 = btoa(
      uint8Array.reduce((data, byte) => data + String.fromCharCode(byte), "")
    );

    // Determine MIME type
    const mimeType = media.mimeType ?? guessMimeType(filename);
    const dataUrl = `data:${mimeType};base64,${base64}`;

    // Cache the result
    mediaCache.set(filename, dataUrl);

    return dataUrl;
  } catch {
    console.warn(`Failed to load media: ${filename}`);
    return null;
  }
}

/**
 * Guess MIME type from filename extension
 */
function guessMimeType(filename: string): string {
  const ext = filename.split(".").pop()?.toLowerCase() ?? "";
  const mimeTypes: Record<string, string> = {
    jpg: "image/jpeg",
    jpeg: "image/jpeg",
    png: "image/png",
    gif: "image/gif",
    webp: "image/webp",
    svg: "image/svg+xml",
    mp3: "audio/mpeg",
    wav: "audio/wav",
    ogg: "audio/ogg",
    mp4: "video/mp4",
    webm: "video/webm",
  };
  return mimeTypes[ext] ?? "application/octet-stream";
}

/**
 * Extract media filenames from HTML content
 * Finds src="filename" patterns (excluding URLs)
 */
export function extractMediaFilenames(html: string): string[] {
  const filenames: string[] = [];

  // Match src="..." patterns
  const srcPattern = /src="([^"]+)"/g;
  let match: RegExpExecArray | null;

  while ((match = srcPattern.exec(html)) !== null) {
    const src = match[1];
    // Skip URLs (http, https, data)
    if (src && !src.startsWith("http") && !src.startsWith("data:")) {
      filenames.push(src);
    }
  }

  return filenames;
}

/**
 * Process HTML content and replace media references with data URLs
 * Returns the processed HTML with embedded media
 */
export async function processMediaInHtml(html: string): Promise<string> {
  const filenames = extractMediaFilenames(html);

  if (filenames.length === 0) {
    return html;
  }

  // Load all media in parallel
  const mediaPromises = filenames.map(async (filename) => {
    const dataUrl = await getMediaDataUrl(filename);
    return { filename, dataUrl };
  });

  const results = await Promise.all(mediaPromises);

  // Replace filenames with data URLs
  let processedHtml = html;
  for (const { filename, dataUrl } of results) {
    if (dataUrl) {
      // Replace src="filename" with src="data:..."
      processedHtml = processedHtml.replace(
        new RegExp(`src="${escapeRegExp(filename)}"`, "g"),
        `src="${dataUrl}"`
      );
    }
  }

  return processedHtml;
}

/**
 * Escape special regex characters
 */
function escapeRegExp(string: string): string {
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Clear the media cache
 */
export function clearMediaCache(): void {
  mediaCache.clear();
}
