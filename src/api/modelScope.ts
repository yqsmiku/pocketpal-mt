import axios from 'axios';

import {urls} from '../config';
import {hfUserAgent} from '../utils/hfUserAgent';
import type {
  HuggingFaceModel,
  HuggingFaceModelsResponse,
  ModelFileDetails,
} from '../utils/types';

interface ModelScopeModel {
  id: string;
  downloads: number;
  likes: number;
  created_at: string;
  last_modified: string;
  tags: string[];
  private: boolean;
  gated: boolean;
}

interface ModelScopeModelsEnvelope {
  success: boolean;
  message?: string;
  data?: {
    models: ModelScopeModel[];
    total_count: number;
    page_number: number;
    page_size: number;
  };
}

interface ModelScopeRepoFile {
  Type: 'blob' | 'tree';
  Path: string;
  Size: number;
  Sha256: string;
  IsLFS: boolean;
}

interface ModelScopeFilesEnvelope {
  Code: number;
  Success: boolean;
  Message?: string;
  Data?: {
    Files: ModelScopeRepoFile[];
  };
}

const headers = () => ({'User-Agent': hfUserAgent()});

const toHuggingFaceModel = (model: ModelScopeModel): HuggingFaceModel => ({
  _id: model.id,
  id: model.id,
  author: model.id.split('/')[0] || '',
  gated: model.gated,
  inference: 'cold',
  lastModified: model.last_modified,
  likes: model.likes || 0,
  trendingScore: 0,
  private: model.private,
  sha: '',
  downloads: model.downloads || 0,
  tags: model.tags || [],
  library_name:
    model.tags
      ?.find(tag => tag.startsWith('library:'))
      ?.slice('library:'.length) || '',
  createdAt: model.created_at,
  model_id: model.id,
  siblings: [],
  url: urls.modelScopeWebPage(model.id),
  source: 'modelscope',
});

export async function fetchModelScopeModels({
  search,
  author,
  sort,
  limit = 10,
  nextPageUrl,
}: {
  search?: string;
  author?: string;
  sort?: string;
  limit?: number;
  nextPageUrl?: string;
}): Promise<HuggingFaceModelsResponse> {
  const query = search?.trim();
  const params: Record<string, string | number> = {
    search: query?.toLowerCase().includes('gguf')
      ? query
      : [query, 'GGUF'].filter(Boolean).join(' '),
    ...(author ? {author} : {}),
    ...(sort ? {sort} : {}),
    page_number: 1,
    page_size: limit,
  };
  const response = await axios.get<ModelScopeModelsEnvelope>(
    nextPageUrl || urls.modelScopeModelsList(),
    nextPageUrl ? {headers: headers()} : {params, headers: headers()},
  );
  const data = response.data.data;
  if (!response.data.success || !data) {
    throw new Error(
      response.data.message || 'Failed to fetch ModelScope models',
    );
  }

  const hasMore = data.page_number * data.page_size < data.total_count;
  let nextLink: string | null = null;
  if (hasMore) {
    const nextUrl = new URL(nextPageUrl || urls.modelScopeModelsList());
    if (!nextPageUrl) {
      Object.entries(params).forEach(([key, value]) => {
        if (value !== '') {
          nextUrl.searchParams.set(key, String(value));
        }
      });
    }
    nextUrl.searchParams.set('page_number', String(data.page_number + 1));
    nextUrl.searchParams.set('page_size', String(data.page_size));
    nextLink = nextUrl.toString();
  }

  return {
    models: data.models.map(toHuggingFaceModel),
    nextLink,
  };
}

const fetchModelScopeDirectory = async (
  modelId: string,
  root?: string,
): Promise<ModelScopeRepoFile[]> => {
  const response = await axios.get<ModelScopeFilesEnvelope>(
    urls.modelScopeModelFiles(modelId),
    {
      params: {
        Revision: 'master',
        ...(root ? {Root: root} : {}),
      },
      headers: headers(),
    },
  );
  if (response.data.Code !== 200 || !response.data.Success) {
    throw new Error(
      response.data.Message || 'Failed to fetch ModelScope model files',
    );
  }
  return response.data.Data?.Files || [];
};

export const fetchModelScopeModelFilesDetails = async (
  modelId: string,
): Promise<ModelFileDetails[]> => {
  const directories: Array<string | undefined> = [undefined];
  const files: ModelFileDetails[] = [];

  while (directories.length > 0) {
    const directory = directories.shift();
    const entries = await fetchModelScopeDirectory(modelId, directory);
    for (const entry of entries) {
      if (entry.Type === 'tree') {
        directories.push(entry.Path);
      } else {
        files.push({
          type: entry.Type,
          path: entry.Path,
          size: entry.Size,
          oid: entry.Sha256,
          lfs: entry.IsLFS
            ? {
                oid: entry.Sha256,
                size: entry.Size,
                pointerSize: 0,
              }
            : undefined,
        });
      }
    }
  }

  return files;
};
