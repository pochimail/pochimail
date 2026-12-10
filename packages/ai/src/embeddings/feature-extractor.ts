export interface FeatureExtractor {
  extract(texts: readonly string[]): Promise<Float32Array[]>;
  dispose(): Promise<void>;
}

export type LoadExtractor = (modelDir: string) => Promise<FeatureExtractor>;
