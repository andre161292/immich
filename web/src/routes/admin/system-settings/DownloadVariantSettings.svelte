<script lang="ts">
  import SettingInputField from '#lib/components/shared-components/settings/SettingInputField.svelte';
  import SettingSwitch from '#lib/components/shared-components/settings/SettingSwitch.svelte';
  import SystemConfigButtonRow from '#lib/components/shared-components/settings/SystemConfigButtonRow.svelte';
  import { SettingInputFieldType } from '#lib/constants.ts';
  import { createPreloadedQuery } from '#lib/queries/client.ts';
  import { getAdminConfigQuery } from '#lib/queries/config-admin.query.ts';
  import { resetDownloadVariantsConfig } from '#lib/utils/download-variants.ts';
  import { cloneDeep } from 'lodash-es';
  import { t } from 'svelte-i18n';
  import { fade } from 'svelte/transition';

  const query = createPreloadedQuery(getAdminConfigQuery);
  const config = $derived(query.data);
  let configToEdit = $state(cloneDeep(config));

  $effect(() => {
    // the public config is cached, pick up changes after saving
    void config.downloadVariants;
    resetDownloadVariantsConfig();
  });
</script>

<div>
  <div in:fade={{ duration: 500 }}>
    <form autocomplete="off" onsubmit={(event) => event.preventDefault()}>
      <div class="ms-4 mt-4 flex flex-col gap-4">
        <SettingSwitch
          title={$t('admin.download_variants_enabled')}
          subtitle={$t('admin.download_variants_enabled_description')}
          key="downloadVariants.enabled"
          bind:checked={configToEdit.downloadVariants.enabled}
        />

        <SettingSwitch
          title={$t('admin.download_variants_shared_links')}
          subtitle={$t('admin.download_variants_shared_links_description')}
          disabled={!configToEdit.downloadVariants.enabled}
          key="downloadVariants.sharedLinks"
          bind:checked={configToEdit.downloadVariants.sharedLinks}
        />

        <hr />

        <SettingInputField
          inputType={SettingInputFieldType.NUMBER}
          label={$t('admin.download_variants_image_quality')}
          description={$t('admin.download_variants_image_quality_description')}
          key="downloadVariants.imageQuality"
          bind:value={configToEdit.downloadVariants.imageQuality}
          min={1}
          max={100}
          required={true}
          disabled={!configToEdit.downloadVariants.enabled}
          isEdited={configToEdit.downloadVariants.imageQuality !== config.downloadVariants.imageQuality}
        />

        <SettingInputField
          inputType={SettingInputFieldType.NUMBER}
          label={$t('admin.download_variants_max_assets')}
          description={$t('admin.download_variants_max_assets_description')}
          key="downloadVariants.maxAssetsPerRequest"
          bind:value={configToEdit.downloadVariants.maxAssetsPerRequest}
          min={1}
          required={true}
          disabled={!configToEdit.downloadVariants.enabled}
          isEdited={configToEdit.downloadVariants.maxAssetsPerRequest !== config.downloadVariants.maxAssetsPerRequest}
        />

        <SettingInputField
          inputType={SettingInputFieldType.NUMBER}
          label={$t('admin.download_variants_max_videos')}
          description={$t('admin.download_variants_max_videos_description')}
          key="downloadVariants.maxVideosPerRequest"
          bind:value={configToEdit.downloadVariants.maxVideosPerRequest}
          min={0}
          required={true}
          disabled={!configToEdit.downloadVariants.enabled}
          isEdited={configToEdit.downloadVariants.maxVideosPerRequest !== config.downloadVariants.maxVideosPerRequest}
        />

        <SettingInputField
          inputType={SettingInputFieldType.NUMBER}
          label={$t('admin.download_variants_max_active')}
          description={$t('admin.download_variants_max_active_description')}
          key="downloadVariants.maxActiveRequests"
          bind:value={configToEdit.downloadVariants.maxActiveRequests}
          min={1}
          required={true}
          disabled={!configToEdit.downloadVariants.enabled}
          isEdited={configToEdit.downloadVariants.maxActiveRequests !== config.downloadVariants.maxActiveRequests}
        />

        <hr />

        <SettingInputField
          inputType={SettingInputFieldType.NUMBER}
          label={$t('admin.download_variants_cache_days')}
          description={$t('admin.download_variants_cache_days_description')}
          key="downloadVariants.cacheDays"
          bind:value={configToEdit.downloadVariants.cacheDays}
          min={1}
          required={true}
          isEdited={configToEdit.downloadVariants.cacheDays !== config.downloadVariants.cacheDays}
        />

        <SettingInputField
          inputType={SettingInputFieldType.NUMBER}
          label={$t('admin.download_variants_cache_size')}
          description={$t('admin.download_variants_cache_size_description')}
          key="downloadVariants.cacheSizeGb"
          bind:value={configToEdit.downloadVariants.cacheSizeGb}
          min={1}
          required={true}
          isEdited={configToEdit.downloadVariants.cacheSizeGb !== config.downloadVariants.cacheSizeGb}
        />

        <SystemConfigButtonRow bind:configToEdit keys={['downloadVariants']} />
      </div>
    </form>
  </div>
</div>
