export declare function parseCsv(text: string): Record<string, string>[];
export declare function sampleJokes(
  rows: Record<string, string>[],
  limit?: number,
): { setup: string; punchline: string }[];
export declare const SOURCE_URL: string;
