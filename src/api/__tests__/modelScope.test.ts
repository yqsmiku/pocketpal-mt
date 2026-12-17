import axios from 'axios';

import {urls} from '../../config';
import {
  fetchModelScopeModelFilesDetails,
  fetchModelScopeModels,
} from '../modelScope';

jest.mock('axios');

const mockedAxios = axios as jest.Mocked<typeof axios>;

const modelResponse = {
  id: 'unsloth/Qwen-GGUF',
  downloads: 1234,
  likes: 56,
  created_at: '2025-01-01T00:00:00Z',
  last_modified: '2025-02-01T00:00:00Z',
  tags: ['library:gguf', 'custom_tag:qwen'],
  private: false,
  gated: false,
};

describe('ModelScope API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('searches GGUF models and maps them to the shared model shape', async () => {
    mockedAxios.get.mockResolvedValue({
      data: {
        success: true,
        data: {
          models: [modelResponse],
          total_count: 25,
          page_number: 1,
          page_size: 10,
        },
      },
    });

    const result = await fetchModelScopeModels({
      search: 'Qwen',
      author: 'unsloth',
      sort: 'downloads',
      limit: 10,
    });

    expect(mockedAxios.get).toHaveBeenCalledWith(
      urls.modelScopeModelsList(),
      expect.objectContaining({
        params: {
          search: 'Qwen GGUF',
          author: 'unsloth',
          sort: 'downloads',
          page_number: 1,
          page_size: 10,
        },
      }),
    );
    expect(result.models[0]).toEqual(
      expect.objectContaining({
        id: modelResponse.id,
        author: 'unsloth',
        downloads: 1234,
        likes: 56,
        source: 'modelscope',
        url: 'https://modelscope.cn/models/unsloth/Qwen-GGUF',
        siblings: [],
      }),
    );

    const nextUrl = new URL(result.nextLink!);
    expect(nextUrl.searchParams.get('search')).toBe('Qwen GGUF');
    expect(nextUrl.searchParams.get('author')).toBe('unsloth');
    expect(nextUrl.searchParams.get('sort')).toBe('downloads');
    expect(nextUrl.searchParams.get('page_number')).toBe('2');
    expect(nextUrl.searchParams.get('page_size')).toBe('10');
  });

  it('uses the supplied next-page URL and keeps its filters', async () => {
    mockedAxios.get.mockResolvedValue({
      data: {
        success: true,
        data: {
          models: [modelResponse],
          total_count: 25,
          page_number: 2,
          page_size: 10,
        },
      },
    });
    const nextPageUrl =
      'https://modelscope.cn/openapi/v1/models?search=Qwen+GGUF&page_number=2&page_size=10';

    const result = await fetchModelScopeModels({nextPageUrl});

    expect(mockedAxios.get).toHaveBeenCalledWith(
      nextPageUrl,
      expect.objectContaining({headers: expect.anything()}),
    );
    expect(mockedAxios.get.mock.calls[0][1]).not.toHaveProperty('params');
    const nextUrl = new URL(result.nextLink!);
    expect(nextUrl.searchParams.get('search')).toBe('Qwen GGUF');
    expect(nextUrl.searchParams.get('page_number')).toBe('3');
  });

  it('rejects an unsuccessful model-list response', async () => {
    mockedAxios.get.mockResolvedValue({
      data: {success: false, message: 'Request failed'},
    });

    await expect(fetchModelScopeModels({})).rejects.toThrow('Request failed');
  });

  it('walks nested directories and normalizes file details', async () => {
    mockedAxios.get
      .mockResolvedValueOnce({
        data: {
          Code: 200,
          Success: true,
          Data: {
            Files: [
              {
                Type: 'tree',
                Path: 'nested',
                Size: 0,
                Sha256: '',
                IsLFS: false,
              },
              {
                Type: 'blob',
                Path: 'root.gguf',
                Size: 100,
                Sha256: 'root-sha',
                IsLFS: true,
              },
            ],
          },
        },
      })
      .mockResolvedValueOnce({
        data: {
          Code: 200,
          Success: true,
          Data: {
            Files: [
              {
                Type: 'blob',
                Path: 'nested/model.gguf',
                Size: 200,
                Sha256: 'nested-sha',
                IsLFS: false,
              },
            ],
          },
        },
      });

    const files = await fetchModelScopeModelFilesDetails('owner/repo');

    expect(mockedAxios.get).toHaveBeenNthCalledWith(
      1,
      urls.modelScopeModelFiles('owner/repo'),
      expect.objectContaining({params: {Revision: 'master'}}),
    );
    expect(mockedAxios.get).toHaveBeenNthCalledWith(
      2,
      urls.modelScopeModelFiles('owner/repo'),
      expect.objectContaining({
        params: {Revision: 'master', Root: 'nested'},
      }),
    );
    expect(files).toEqual([
      {
        type: 'blob',
        path: 'root.gguf',
        size: 100,
        oid: 'root-sha',
        lfs: {oid: 'root-sha', size: 100, pointerSize: 0},
      },
      {
        type: 'blob',
        path: 'nested/model.gguf',
        size: 200,
        oid: 'nested-sha',
        lfs: undefined,
      },
    ]);
  });

  it('encodes ModelScope file download paths', () => {
    expect(
      urls.modelScopeDownloadFile('owner/repo', 'nested/my model #1.gguf'),
    ).toBe(
      'https://modelscope.cn/models/owner/repo/resolve/master/nested/my%20model%20%231.gguf',
    );
  });
});
