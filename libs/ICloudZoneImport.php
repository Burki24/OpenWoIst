<?php

declare(strict_types=1);

namespace OpenWoIst;

use InvalidArgumentException;
use Throwable;

trait ICloudZoneImport
{
    private const ICLOUD_PRESENCE_MODULE = '{00438FA2-CF5C-45B0-AFF0-A5A5CE66595E}';
    private const MAX_ZONE_IMPORT_ROWS = 64;

    private function handleICloudZoneImport(string $action, mixed $value): bool
    {
        if (!in_array($action, ['PreviewICloudZones', 'AddICloudZones'], true)) {
            return false;
        }
        $request = is_string($value) && strlen($value) <= 65536 ? json_decode($value, true, 12) : null;
        [$preview, $message, $updated] = $this->prepareICloudZoneImport(is_array($request) ? $request : [], $action === 'AddICloudZones');
        if ($updated !== null) {
            $this->UpdateFormField('Zones', 'values', json_encode($updated, JSON_THROW_ON_ERROR | JSON_PRESERVE_ZERO_FRACTION));
        }
        $this->UpdateFormField('ZoneImportPreview', 'values', json_encode($preview, JSON_THROW_ON_ERROR));
        $this->UpdateFormField('ZoneImportMessage', 'caption', $this->Translate($message));
        $this->UpdateFormField('ZoneImportAdd', 'enabled', in_array(true, array_column($preview, 'editable'), true));
        return true;
    }

    private function prepareICloudZoneImport(array $request, bool $add): array
    {
        $sourceID = $request['instance'] ?? null;
        if (!is_int($sourceID) || $sourceID <= 0) {
            return [[], 'Select an iCloud Presence instance.', null];
        }
        $buffer = $request['buffer'] ?? null;
        $rows = $this->zoneImportRows($request['zones'] ?? null);
        $selected = $this->zoneImportRows($request['selection'] ?? []);
        $invalidTarget = [[], 'Check the current zones and boundary buffer before importing.', null];
        if ($rows === null || $selected === null || !is_int($buffer) || $buffer < 0 || $buffer > 10000) {
            return $invalidTarget;
        }
        try {
            $existing = $this->normalizeLocationZones($rows);
        } catch (InvalidArgumentException) {
            return $invalidTarget;
        }
        if ($existing !== [] && min(array_column($existing, 'radius')) <= $buffer) {
            return $invalidTarget;
        }
        $source = $this->readICloudPresenceZones($sourceID);
        if ($source === null || $source === []) {
            return [[], $source === null ? 'The selected iCloud Presence zones could not be read.' : 'The selected iCloud Presence instance has no zones.', null];
        }
        [$preview, $candidates] = $this->previewICloudZones($sourceID, $source, $existing, $buffer);
        if (!$add) {
            return [$preview, $candidates === [] ? 'No zones can be added. Check the preview.' : 'Select the zones to add.', null];
        }
        $keys = [];
        foreach ($selected as $row) {
            if (($row['selected'] ?? false) === true && is_string($row['key'] ?? null)) {
                $keys[$row['key']] = true;
            }
        }
        $additions = array_values(array_slice(array_intersect_key($candidates, $keys), 0, self::MAX_ZONE_IMPORT_ROWS - count($rows)));
        if ($additions === []) {
            return [$preview, 'No selected zones were added. Check the preview and select eligible zones.', null];
        }
        [$preview] = $this->previewICloudZones($sourceID, $source, [...$existing, ...$additions], $buffer);
        return [$preview, 'Apply changes to save the added zones.', [...$rows, ...$additions]];
    }

    private function zoneImportRows(mixed $value): ?array
    {
        if (is_string($value) && strlen($value) <= 65536) {
            $value = json_decode($value, true, 8);
        }
        return is_array($value) && array_is_list($value) && count($value) <= self::MAX_ZONE_IMPORT_ROWS ? $value : null;
    }

    private function readICloudPresenceZones(int $sourceID): ?array
    {
        try {
            if (IPS_InstanceExists($sourceID) && IPS_GetInstance($sourceID)['ModuleInfo']['ModuleID'] === self::ICLOUD_PRESENCE_MODULE) {
                return $this->zoneImportRows(IPS_GetProperty($sourceID, 'Zones'));
            }
        } catch (Throwable) {
            // The instance can disappear between checking its module and reading its zones.
        }
        return null;
    }

    private function previewICloudZones(int $sourceID, array $source, array $existing, int $buffer): array
    {
        $preview = [];
        $candidates = [];
        $full = count($existing) >= self::MAX_ZONE_IMPORT_ROWS;
        foreach ($source as $index => $row) {
            $item = ['key' => '', 'selected' => false, 'name' => '', 'latitude' => '', 'longitude' => '', 'radius' => '', 'editable' => false];
            try {
                [$zone] = $this->normalizeLocationZones([$row]);
                unset($zone['id']);
                $item = array_replace($item, $zone);
                $status = $this->zoneImportConflict($zone, $existing) ?? match (true) {
                    $zone['radius'] <= $buffer => 'Radius must exceed the boundary buffer.',
                    $full                      => 'The zone list is full.',
                    default                    => 'Ready to import'
                };
                if ($status === 'Ready to import') {
                    $key = hash('sha256', json_encode([$sourceID, $index, $zone], JSON_THROW_ON_ERROR));
                    $item['key'] = $key;
                    $item['editable'] = true;
                    $candidates[$key] = $zone;
                    $existing[] = $zone;
                }
            } catch (InvalidArgumentException) {
                $status = 'Invalid source zone.';
            }
            $item['status'] = $this->Translate($status);
            $preview[] = $item;
        }
        return [$preview, $candidates];
    }

    private function zoneImportConflict(array $zone, array $existing): ?string
    {
        $nameConflict = false;
        foreach ($existing as $other) {
            if (round($zone['latitude'], 6) === round($other['latitude'], 6)
                && round($zone['longitude'], 6) === round($other['longitude'], 6) && $zone['radius'] === $other['radius']) {
                return 'Already present';
            }
            $nameConflict = $nameConflict || preg_match('/\A' . preg_quote($zone['name'], '/') . '\z/iu', $other['name']) === 1;
        }
        return $nameConflict ? 'Zone name already in use.' : null;
    }
}
