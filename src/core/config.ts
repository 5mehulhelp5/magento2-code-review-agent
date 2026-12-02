import path from "node:path";

export interface AppConfig {
  projectRoot: string;
  reviewProfile: string;
  maxFileBytes: number;
}

export function loadConfig(): AppConfig {
  const projectRoot = path.resolve(
    process.env.MAGENTO_PROJECT_ROOT?.trim() || process.cwd()
  );
  const parsedMax = Number.parseInt(process.env.MAGENTO_MAX_FILE_BYTES || "500000", 10);

  return {
    projectRoot,
    reviewProfile: process.env.MAGENTO_REVIEW_PROFILE || "standard",
    maxFileBytes: Number.isFinite(parsedMax) && parsedMax > 0 ? parsedMax : 500000
  };
}
