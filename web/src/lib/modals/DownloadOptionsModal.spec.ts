import { authManager } from '#lib/managers/auth-manager.svelte.ts';
import { queryClient } from '#lib/queries/client.ts';
import { COMPATIBLE_VARIANT, ORIGINAL_VARIANT } from '#lib/utils/download-variants.ts';
import { factory } from '#test/unit/factories.ts';
import { test } from '#test/unit/fixtures.ts';
import { DownloadImageFormat, DownloadVideoCodec } from '@immich/sdk';
import { beforeEach, describe, expect, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';
import DownloadOptionsModal from './DownloadOptionsModal.svelte';

describe('DownloadOptionsModal', () => {
  const onClose = vi.fn();
  const custom = { ...COMPATIBLE_VARIANT, imageFormat: DownloadImageFormat.Webp, videoCodec: DownloadVideoCodec.Hevc };

  const download = () => page.getByRole('button', { name: 'download', exact: true }).click();
  const skipLivePhotoVideos = () => page.getByRole('switch', { name: 'download_exclude_live_photo_videos' });
  const rememberChoice = () => page.getByRole('switch', { name: 'download_remember_choice' });

  beforeEach(() => {
    onClose.mockReset();
    authManager.setUser(factory.user());
    authManager.setPreferences(factory.preferences());
  });

  test('should return the preset that was selected before', async () => {
    await render(DownloadOptionsModal, { variant: COMPATIBLE_VARIANT, onClose });

    await expect.element(page.getByText('download_preset_compatible_description')).toBeInTheDocument();
    await download();

    expect(onClose).toHaveBeenCalledWith({
      variant: COMPATIBLE_VARIANT,
      excludeLivePhotoVideos: true,
      remember: false,
    });
  });

  test('should show the custom options', async () => {
    await render(DownloadOptionsModal, { variant: custom, onClose });

    await expect.element(page.getByText('photos', { exact: true })).toBeInTheDocument();
    await expect.element(page.getByText('videos', { exact: true })).toBeInTheDocument();
    await download();

    expect(onClose).toHaveBeenCalledWith({ variant: custom, excludeLivePhotoVideos: true, remember: false });
  });

  test('should only show the options for the selected media', async () => {
    await render(DownloadOptionsModal, { variant: custom, hasVideos: false, onClose });

    await expect.element(page.getByText('photos', { exact: true })).toBeInTheDocument();
    await expect.element(page.getByText('videos', { exact: true })).not.toBeInTheDocument();
  });

  test('should offer to remember the choice', async () => {
    await render(DownloadOptionsModal, { variant: ORIGINAL_VARIANT, hasLivePhotos: false, onClose });

    await rememberChoice().click();
    await download();

    expect(onClose).toHaveBeenCalledWith({ variant: ORIGINAL_VARIANT, excludeLivePhotoVideos: true, remember: true });
  });

  test('should not offer to remember the choice to shared link visitors', async () => {
    queryClient.clear();
    await render(DownloadOptionsModal, { variant: ORIGINAL_VARIANT, onClose });

    await expect.element(skipLivePhotoVideos()).toBeInTheDocument();
    await expect.element(rememberChoice()).not.toBeInTheDocument();
  });

  test('should skip live photo videos by default', async () => {
    await render(DownloadOptionsModal, { variant: ORIGINAL_VARIANT, onClose });

    await expect.element(skipLivePhotoVideos()).toBeChecked();
    await skipLivePhotoVideos().click();
    await download();

    expect(onClose).toHaveBeenCalledWith({ variant: ORIGINAL_VARIANT, excludeLivePhotoVideos: false, remember: false });
  });

  test('should not offer to skip live photo videos without live photos', async () => {
    await render(DownloadOptionsModal, { variant: ORIGINAL_VARIANT, hasLivePhotos: false, onClose });

    await expect.element(rememberChoice()).toBeInTheDocument();
    await expect.element(skipLivePhotoVideos()).not.toBeInTheDocument();
  });
});
