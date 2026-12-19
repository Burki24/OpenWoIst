<?php

declare(strict_types=1);

final class FixtureICloudPresence extends IPSModuleStrict
{
    public function Create(): void
    {
        parent::Create();
        $this->RegisterPropertyString('Zones', '[]');
    }
}

final class FixtureZoneImportMap extends OpenWoIst
{
    public array $formChanges = [];

    protected function UpdateFormField(string $Field, string $Parameter, mixed $Value): bool
    {
        $this->formChanges[$Field][$Parameter] = $Value;
        return true;
    }

    protected function LoadConfigurationForm(): array
    {
        return json_decode(file_get_contents(__DIR__ . '/../OpenWoIst/form.json'), true, 64, JSON_THROW_ON_ERROR);
    }
}

final class FixtureConsoleZoneList implements IteratorAggregate, JsonSerializable
{
    public function __construct(private array $rows)
    {
    }

    public function getIterator(): Traversable
    {
        return new ArrayIterator($this->rows);
    }

    public function jsonSerialize(): ?array
    {
        // The native IPSList serializes the focused row, not the table.
        return $this->rows[0] ?? null;
    }
}

$presenceModule = '{00438FA2-CF5C-45B0-AFF0-A5A5CE66595E}';
$modules = $metadata->getValue();
$originalModules = $modules;
$modules[$presenceModule] = array_replace($modules[$mapModule], ['Class' => FixtureICloudPresence::class, 'ModuleID' => $presenceModule]);
$modules[$mapModule]['Class'] = FixtureZoneImportMap::class;
$metadata->setValue(null, $modules);
$importID = IPS_CreateInstance($mapModule);
$presenceID = IPS_CreateInstance($presenceModule);
$otherPresenceID = IPS_CreateInstance($presenceModule);
$importMap = IPS\InstanceManager::getInstanceInterface($importID);
$modules[$mapModule] = $originalModules[$mapModule];
$metadata->setValue(null, $modules);

$json = static fn (array $value): string => json_encode($value, JSON_THROW_ON_ERROR | JSON_PRESERVE_ZERO_FRACTION);
$zone = static fn (string $name, float $latitude, int $radius = 100): array => ['name' => $name, 'latitude' => $latitude, 'longitude' => 13.5, 'radius' => $radius];
$existingZone = $zone('Büro', 52.51);
$manualZone = $zone('Manual draft', 52.52);
$firstZone = $zone('First import', 52.53);
$nextZone = $zone('Second import', 52.54);
$otherZone = $zone('Other group', 52.55);
$sourceZones = [
    $zone('Same circle from iCloud', 52.51),
    $zone('Büro', 52.50),
    $zone('Small zone', 52.56, 25),
    $zone('Invalid coordinates', 91.0),
    $firstZone + ['id' => 'reference', 'reference' => true, 'customGPS' => true, 'hysteresis' => 45],
    $nextZone,
    $zone('Repeated circle in source', 52.54)
];
IPS_SetProperty($presenceID, 'Zones', $json($sourceZones));
IPS_SetProperty($otherPresenceID, 'Zones', $json([$otherZone]));
IPS_SetProperty($importID, 'Zones', $json([$existingZone]));
IPS_SetProperty($importID, 'EnableIPSView', true);
IPS_ApplyChanges($presenceID);
IPS_ApplyChanges($otherPresenceID);
IPS_ApplyChanges($importID);

$getImportFields = static function () use ($importMap): array
{
    $elements = array_column(json_decode($importMap->GetConfigurationForm(), true, 64, JSON_THROW_ON_ERROR)['elements'], null, 'name');
    return array_column(array_column($elements['ZoneSettings']['items'], null, 'name')['ZoneImport']['items'], null, 'name');
};
$importFields = $getImportFields();
check($importFields['ZoneImportSource']['validModules'] === [$presenceModule]
    && str_contains(implode("\n", (array) $importFields['ZoneImportSource']['onChange']), 'PreviewICloudZones')
    && str_contains(implode("\n", (array) $importFields['ZoneImportAdd']['onClick']), 'AddICloudZones'), 'The form must offer the iCloud Presence import through its normal controls.');

$runImport = static function (string $action, int $id, array $zones, array $selection = [], int $buffer = 25) use ($importMap, $json): array
{
    $importMap->formChanges = [];
    $importMap->RequestAction($action, $json(['instance' => $id, 'zones' => $json($zones), 'buffer' => $buffer, 'selection' => $selection]));
    return $importMap->formChanges;
};
$previewRows = static fn (array $changes): array => json_decode($changes['ZoneImportPreview']['values'], true, 32, JSON_THROW_ON_ERROR);
$formZones = static fn (array $changes): array => json_decode($changes['Zones']['values'], true, 32, JSON_THROW_ON_ERROR);
$selection = static fn (array $row): array => ['key' => $row['key'], 'selected' => true];
$consoleAction = static function (string|array $action, array $rows, array $selection = []) use ($importMap, $importID, $presenceID): array
{
    $id = $importID;
    $ZoneImportSource = $presenceID;
    $Zones = new FixtureConsoleZoneList($rows);
    $ZoneImportPreview = new FixtureConsoleZoneList($selection);
    $importMap->formChanges = [];
    eval(implode("\n", (array) $action));
    return $importMap->formChanges;
};

$emptyForm = $consoleAction($importFields['ZoneImportSource']['onChange'], []);
check(
    $previewRows($emptyForm)[4]['editable'] && !$previewRows($emptyForm)[2]['editable'],
    'An empty console list must preview eligible source rows with the saved boundary buffer when that field is unavailable.'
);
IPS_SetProperty($importID, 'ZoneImportSource', $presenceID);
IPS_ApplyChanges($importID);
$reopened = $getImportFields();
check($reopened['ZoneImportPreview']['values'][4]['editable'] && $reopened['ZoneImportAdd']['enabled']
    && IPS_GetProperty($importID, 'Zones') === $json([$existingZone]), 'Saving the selected source alone must reopen its preview and leave saved circles intact.');

$draft = [$existingZone, $manualZone];
$preview = $runImport('PreviewICloudZones', $presenceID, $draft);
$previewItems = $previewRows($preview);
check(!isset($preview['Zones']) && $preview['ZoneImportAdd']['enabled'] === true && count($previewItems) === 7
    && array_column($previewItems, 'editable') === [false, true, false, false, true, true, false]
    && array_column($previewItems, 'selected') === array_fill(0, 7, false), 'Preview must distinguish identical circles from distinct circles with the same name and flag incompatible radii and invalid rows.');
$bulkSelection = $previewItems;
$bulkSelection[1]['selected'] = true;
$bulkSelection[4]['selected'] = true;
$bulkDraft = $formZones($consoleAction($importFields['ZoneImportAdd']['onClick'], $draft, $bulkSelection));
check(
    array_slice($bulkDraft, 0, 2) === $draft && array_column($bulkDraft, 'name') === ['Büro', 'Manual draft', 'Büro', 'First import'],
    'The real add action must retain the entire draft, read all checked rows and accept different circles with identical names.'
);
$firstSelection = $selection($previewItems[4]);
$afterFirst = $runImport('AddICloudZones', $presenceID, $draft, [$firstSelection]);
$draft = $formZones($afterFirst);
check(array_slice($draft, 0, 2) === [$existingZone, $manualZone]
    && array_keys($draft[2]) === ['name', 'latitude', 'longitude', 'radius'] && $draft[2]['name'] === $firstZone['name'], 'Adding a selection must preserve saved and unsaved rows and copy only the circle geometry and name.');
check(IPS_GetProperty($importID, 'Zones') === $json([$existingZone]) && count(tileState($importMap)['zones']) === 1, 'Import must only change the pending form until the user applies it.');

$retry = $runImport('AddICloudZones', $presenceID, $draft, [$firstSelection]);
check(!isset($retry['Zones']), 'Replaying a previous selection with the refreshed draft must not add a duplicate.');
$draft = $formZones($runImport('AddICloudZones', $presenceID, $draft, [$selection($previewRows($retry)[5])]));
check(array_column($draft, 'name') === ['Büro', 'Manual draft', 'First import', 'Second import'], 'Repeated import from the same instance must append the next selected zone.');

$otherPreview = $previewRows($runImport('PreviewICloudZones', $otherPresenceID, $draft));
$oldSelection = $selection($otherPreview[0]);
$otherZone['radius'] = 150;
IPS_SetProperty($otherPresenceID, 'Zones', $json([$otherZone]));
IPS_ApplyChanges($otherPresenceID);
$outdated = $runImport('AddICloudZones', $otherPresenceID, $draft, [$oldSelection]);
check(!isset($outdated['Zones']) && $previewRows($outdated)[0]['radius'] === 150, 'A source change must invalidate the old preview selection and show the new geometry.');
$draft = $formZones($runImport('AddICloudZones', $otherPresenceID, $draft, [$selection($previewRows($outdated)[0])]));
check(count($draft) === 5 && $draft[4]['name'] === 'Other group' && $draft[4]['radius'] === 150.0, 'Another iCloud Presence instance can be imported into the same draft.');
check($previewRows($runImport('PreviewICloudZones', $accountID, $draft)) === [], 'An iCloud account is not an iCloud Presence source.');
check(IPS_GetProperty($presenceID, 'Zones') === $json($sourceZones) && IPS_GetProperty($otherPresenceID, 'Zones') === $json([$otherZone]), 'Import must leave both source configurations unchanged.');

IPS_SetProperty($importID, 'Zones', $json($draft));
IPS_ApplyChanges($importID);
$access = bootstrap($importMap->GetIPSViewHTML())['options'];
[$status, $state] = mapRequest($importMap, dirname($access['page']) . '/state', token: $access['token']);
$tileZones = tileState($importMap)['zones'];
check($status === 200 && count($tileZones) === 5 && $tileZones[0]['name'] === $existingZone['name']
    && json_decode($state, true, 32, JSON_THROW_ON_ERROR)['zones'] === $tileZones, 'Applying imported circles must show them in both outputs and preserve the existing first zone.');
$saved = $previewRows($runImport('PreviewICloudZones', $presenceID, json_decode(IPS_GetProperty($importID, 'Zones'), true, 32, JSON_THROW_ON_ERROR)));
check(array_column($saved, 'editable') === [false, true, false, false, false, false, false], 'Reopening after saving must skip circles already imported and still offer the unused circle sharing a name.');
$sameNameDraft = $formZones($runImport('AddICloudZones', $presenceID, $draft, [$selection($saved[1])]));
IPS_SetProperty($importID, 'Zones', $json($sameNameDraft));
IPS_ApplyChanges($importID);
$sameNameCircles = array_filter(tileState($importMap)['zones'], static fn (array $zone): bool => $zone['name'] === 'Büro');
check(array_column($sameNameCircles, 'latitude') === [52.51, 52.50], 'Applying different circles with identical names must preserve both positions.');
