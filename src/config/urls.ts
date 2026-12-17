import {FIREBASE_FUNCTIONS_URL} from '@env';

export const HF_DOMAIN = 'https://huggingface.co';
export const HF_API_BASE = `${HF_DOMAIN}/api/models`;
export const MODELSCOPE_DOMAIN = 'https://modelscope.cn';
export const MODELSCOPE_API_BASE = `${MODELSCOPE_DOMAIN}/openapi/v1/models`;
export const MODELSCOPE_LEGACY_API_BASE = `${MODELSCOPE_DOMAIN}/api/v1/models`;

// Fallback for Firebase Functions URL if not configured
const FIREBASE_BASE =
  FIREBASE_FUNCTIONS_URL || 'https://placeholder-firebase-functions.com';

export const urls = {
  // API URLs
  modelsList: () => `${HF_API_BASE}`,
  modelTree: (modelId: string) => `${HF_API_BASE}/${modelId}/tree/main`,
  modelSpecs: (modelId: string) => `${HF_API_BASE}/${modelId}`,
  modelScopeModelsList: () => `${MODELSCOPE_API_BASE}`,
  modelScopeModelFiles: (modelId: string) =>
    `${MODELSCOPE_LEGACY_API_BASE}/${modelId}/repo/files`,

  // Web URLs
  modelDownloadFile: (modelId: string, filename: string) =>
    `${HF_DOMAIN}/${modelId}/resolve/main/${filename}`,
  modelWebPage: (modelId: string) => `${HF_DOMAIN}/${modelId}`,
  modelScopeDownloadFile: (modelId: string, filename: string) =>
    `${MODELSCOPE_DOMAIN}/models/${modelId}/resolve/master/${filename
      .split('/')
      .map(encodeURIComponent)
      .join('/')}`,
  modelScopeWebPage: (modelId: string) =>
    `${MODELSCOPE_DOMAIN}/models/${modelId}`,

  // Benchmark Endpoint
  benchmarkSubmit: () => `${FIREBASE_BASE}/api/v1/submit`,

  // Feedback Endpoint
  feedbackSubmit: () => `${FIREBASE_BASE}/feedback`,
};
