import { downloadRequestManager } from '#lib/managers/download-request-manager.svelte.ts';
import {
  COMPATIBLE_VARIANT,
  DownloadPreset,
  ORIGINAL_VARIANT,
  downloadVariantPreferences,
  getPreset,
  handleDownloadVariant,
  isOriginalVariant,
  resetDownloadVariantsConfig,
  type DownloadOptionsResult,
} from '#lib/utils/download-variants.ts';
import { test } from '#test/unit/fixtures.ts';
import { DownloadImageFormat, DownloadRequestStatus, DownloadVideoCodec, type DownloadRequestDto } from '@immich/sdk';
import { modalManager, toastManager } from '@immich/ui';
import { beforeEach, describe, expect, vi } from 'vitest';

const request: DownloadRequestDto = {
  id: 'request-1',
  name: 'Holiday',
  single: false,
  variant: COMPATIBLE_VARIANT,
  status: DownloadRequestStatus.Preparing,
  total: 2,
  ready: 0,
  failed: 0,
  size: 0,
  createdAt: '2026-10-04T00:00:00.000Z',
  expiresAt: '2026-10-11T00:00:00.000Z',
};

const choose = (result: DownloadOptionsResult | undefined) =>
  vi.spyOn(modalManager, 'show').mockResolvedValue(result as never);

describe('download variants', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(toastManager, 'primary').mockImplementation(() => undefined as never);
    resetDownloadVariantsConfig();
    downloadVariantPreferences.current = { ask: true, variant: { ...ORIGINAL_VARIANT }, excludeLivePhotoVideos: true };
    downloadRequestManager.requests = [];
  });

  describe('getPreset', () => {
    test('should detect the presets', () => {
      expect(getPreset(ORIGINAL_VARIANT)).toBe(DownloadPreset.Original);
      expect(getPreset(COMPATIBLE_VARIANT)).toBe(DownloadPreset.Compatible);
      expect(getPreset({ ...COMPATIBLE_VARIANT, videoCodec: DownloadVideoCodec.Hevc })).toBe(DownloadPreset.Custom);
    });

    test('should treat originals without metadata as originals', () => {
      expect(isOriginalVariant({ ...ORIGINAL_VARIANT, keepMetadata: false })).toBe(true);
      expect(isOriginalVariant({ ...ORIGINAL_VARIANT, imageFormat: DownloadImageFormat.Jpeg })).toBe(false);
    });
  });

  describe('handleDownloadVariant', () => {
    test('should continue with the regular download when the feature is disabled', async ({ api, data }) => {
      api.on({
        getPublicConfig: () => ({
          json: { ...data.publicConfig, downloadVariants: { enabled: false, sharedLinks: false } },
        }),
      });
      const show = vi.spyOn(modalManager, 'show');

      await expect(handleDownloadVariant({ assetIds: ['asset-1'], name: 'test' })).resolves.toEqual({
        handled: false,
        excludeLivePhotoVideos: false,
      });
      expect(show).not.toHaveBeenCalled();
    });

    test('should continue with the regular download when the config cannot be loaded', async ({ api }) => {
      api.on({ getPublicConfig: () => ({ status: 500, json: { message: 'Server error', statusCode: 500 } }) });
      const show = vi.spyOn(modalManager, 'show');

      await expect(handleDownloadVariant({ assetIds: ['asset-1'], name: 'test' })).resolves.toEqual({
        handled: false,
        excludeLivePhotoVideos: false,
      });
      expect(show).not.toHaveBeenCalled();
    });

    test('should stop when the modal is cancelled', async ({ api }) => {
      choose(undefined);

      await expect(handleDownloadVariant({ assetIds: ['asset-1'], name: 'test' })).resolves.toMatchObject({
        handled: true,
      });
      expect(api.createDownloadRequest).not.toHaveBeenCalled();
    });

    test('should continue with the regular download for original files', async ({ api }) => {
      choose({ variant: ORIGINAL_VARIANT, excludeLivePhotoVideos: true, remember: false });

      // the regular download leaves out live photo videos as well
      await expect(handleDownloadVariant({ assetIds: ['asset-1'], name: 'test' })).resolves.toEqual({
        handled: false,
        excludeLivePhotoVideos: true,
      });
      expect(api.createDownloadRequest).not.toHaveBeenCalled();
    });

    test('should continue with the regular download when nothing needs to be converted', async ({ api }) => {
      choose({ variant: COMPATIBLE_VARIANT, excludeLivePhotoVideos: false, remember: false });
      api.on({ createDownloadRequest: () => ({ status: 201, json: { immediate: true } }) });

      await expect(handleDownloadVariant({ assetIds: ['asset-1'], name: 'test', single: true })).resolves.toEqual({
        handled: false,
        excludeLivePhotoVideos: false,
      });
      expect(api.createDownloadRequest).toHaveBeenCalledWith({
        body: {
          assetIds: ['asset-1'],
          name: 'test',
          single: true,
          excludeLivePhotoVideos: false,
          variant: COMPATIBLE_VARIANT,
        },
      });
    });

    test('should track the request when files are being converted', async ({ api }) => {
      choose({ variant: COMPATIBLE_VARIANT, excludeLivePhotoVideos: false, remember: false });
      api.on({
        createDownloadRequest: () => ({
          status: 201,
          json: { immediate: false, request: { ...request, status: DownloadRequestStatus.Ready } },
        }),
      });

      await expect(handleDownloadVariant({ albumId: 'album-1', name: 'Holiday' })).resolves.toMatchObject({
        handled: true,
      });
      expect(api.createDownloadRequest).toHaveBeenCalledWith({
        body: { albumId: 'album-1', name: 'Holiday', excludeLivePhotoVideos: false, variant: COMPATIBLE_VARIANT },
      });
      expect(downloadRequestManager.requests).toEqual([{ ...request, status: DownloadRequestStatus.Ready }]);
      expect(toastManager.primary).toHaveBeenCalledWith('download_preparing', { timeout: 10_000 });
    });

    test('should poll a request until it is ready', async ({ api }) => {
      const ready = { ...request, status: DownloadRequestStatus.Ready, ready: 2, size: 1024 };
      choose({ variant: COMPATIBLE_VARIANT, excludeLivePhotoVideos: false, remember: false });
      api.on({
        createDownloadRequest: () => ({ status: 201, json: { immediate: false, request } }),
        getDownloadRequest: () => ({ json: ready }),
      });

      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      try {
        await handleDownloadVariant({ albumId: 'album-1', name: 'Holiday' });
        expect(downloadRequestManager.requests).toEqual([request]);

        await vi.advanceTimersByTimeAsync(3000);
      } finally {
        vi.useRealTimers();
      }

      await expect.poll(() => downloadRequestManager.requests).toEqual([ready]);
      expect(api.createDownloadRequest).toHaveBeenCalledWith({
        body: { albumId: 'album-1', name: 'Holiday', excludeLivePhotoVideos: false, variant: COMPATIBLE_VARIANT },
      });
      expect(api.getDownloadRequest).toHaveBeenCalledWith({ params: { id: request.id } });
    });

    test('should report an error when the request cannot be created', async ({ api, logger }) => {
      choose({ variant: COMPATIBLE_VARIANT, excludeLivePhotoVideos: false, remember: false });
      api.on({ createDownloadRequest: () => ({ status: 500, json: { message: 'Server error', statusCode: 500 } }) });

      await expect(handleDownloadVariant({ assetIds: ['asset-1'], name: 'test' })).resolves.toMatchObject({
        handled: true,
      });
      expect(api.createDownloadRequest).toHaveBeenCalledWith({
        body: { assetIds: ['asset-1'], name: 'test', excludeLivePhotoVideos: false, variant: COMPATIBLE_VARIANT },
      });
      expect(logger.error).toHaveBeenCalledWith(/\[handleError\].*500/);
      expect(downloadRequestManager.requests).toEqual([]);
    });

    test('should not ask again when the choice was remembered', async ({ api }) => {
      const show = choose({ variant: COMPATIBLE_VARIANT, excludeLivePhotoVideos: true, remember: true });
      api.on({ createDownloadRequest: () => ({ status: 201, json: { immediate: true } }) });

      await handleDownloadVariant({ assetIds: ['asset-1'], name: 'test' });
      await handleDownloadVariant({ assetIds: ['asset-2'], name: 'test' });

      expect(show).toHaveBeenCalledTimes(1);
      expect(api.createDownloadRequest.calls).toHaveLength(2);
      expect(api.createDownloadRequest).toHaveBeenCalledWith({
        body: { assetIds: ['asset-1'], name: 'test', excludeLivePhotoVideos: true, variant: COMPATIBLE_VARIANT },
      });
      expect(api.createDownloadRequest).toHaveBeenCalledWith({
        body: { assetIds: ['asset-2'], name: 'test', excludeLivePhotoVideos: true, variant: COMPATIBLE_VARIANT },
      });
      expect(downloadVariantPreferences.current).toEqual({
        ask: false,
        variant: COMPATIBLE_VARIANT,
        excludeLivePhotoVideos: true,
      });
    });
  });
});
