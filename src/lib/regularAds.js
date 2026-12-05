// Explicit allowlist: never infer eligibility for new or sensitive tools.
const REGULAR_TOOLS = new Set([
  'video-to-gif', 'image-to-gif', 'gif-maker', 'image-compressor',
  'image-resizer', 'jpg-to-png', 'png-to-jpg', 'webp-to-jpg', 'svg-to-png',
  'length-converter', 'weight-converter', 'temperature-converter',
  'time-converter', 'timezone-converter', 'percentage', 'unix-timestamp',
  'uuid-generator', 'area-converter',
  'experience', 'notice-period', 'salary-hike', 'hsn-sac-search', 'gst',

]);
export function isRegularAdTool(tool, hasTool) {
  return Boolean(hasTool && tool?.status === 'live' && !tool.isVariant && REGULAR_TOOLS.has(tool.slug));
}
