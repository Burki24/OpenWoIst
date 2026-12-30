<?php

declare(strict_types=1);

require __DIR__ . '/visu-core.php';

$linkedID = IPS_CreateInstance($mapModule);
$linked = IPS\InstanceManager::getInstanceInterface($linkedID);
IPS_ApplyChanges($linkedID);
$style = new ReflectionMethod($linked, 'IPSViewResolvedStyle');
$previous = $style->invoke($linked);
$fields = $linked->GetConfigurationForm();
check(str_contains($fields, '"VisuToolkitColorSource"') && str_contains($fields, '"IPSViewVisuToolkitColorSource"'), 'Select a core for either designer.');
IPS_SetProperty($linkedID, 'VisuToolkitInstance', $coreID);
IPS_ApplyChanges($linkedID);
$tile = $linked->GetVisualizationTile();
check(str_contains($tile, '--symc-warning:#BD7609') && !str_contains($tile, '#AABBDD'), 'Only warning colors may reach the map.');
check($previous === $style->invoke($linked), 'Linking the tile must not change IPSView.');
check(in_array($coreID, IPS_GetReferenceList($linkedID), true), 'Retain the core reference.');
IPS_SetProperty($linkedID, 'IPSViewVisuToolkitInstance', $coreID);
IPS_ApplyChanges($linkedID);
check($style->invoke($linked)['Warning'] === $coreWarning, 'Inherit the IPSView warning color.');
$coreWarning = '#19B8B8';
$linked->MessageSink(time(), $coreID, IM_CHANGESETTINGS, []);
check(str_contains($linked->GetVisualizationTile(), '--symc-warning:#19B8B8'), 'Apply changed colors.');
IPS_SetProperty($linkedID, 'IPSViewStyleWarningColor', 0);
IPS_ApplyChanges($linkedID);
check($style->invoke($linked)['Warning'] === '#000000', 'A custom IPSView color has priority.');

// The original assignment remains active until the user selects automatic colors.
IPS_SetProperty($linkedID, 'TileVehicleColor', 0x126745);
IPS_SetProperty($linkedID, 'IPSViewDeviceColor', 0x112233);
IPS_SetProperty($linkedID, 'EnableIPSView', true);
IPS_SetProperty($linkedID, 'VisualizationThemeUseCustomColors', true);
IPS_SetProperty($linkedID, 'VisualizationThemeWarningColor', 0x224466);
IPS_ApplyChanges($linkedID);
$frameID = IPS_GetObjectIDByIdent('IPSViewOpenWoIst', $linkedID);
$loader = GetValueString($frameID);
$settings = bootstrap($loader)['options'];
$readIPS = static function () use ($settings, $linked): string
{
    [$status, $response] = mapRequest($linked, dirname($settings['page']) . '/state', token: $settings['token']);
    check($status === 200, 'The map state remains accessible.');
    return json_decode($response, true, 64, JSON_THROW_ON_ERROR)['presentation']['css'];
};
$beforeIPS = $readIPS();
$beforeTile = tileState($linked)['presentation']['css'];
check(!str_contains($linked->GetVisualizationTile(), '--visu-toolkit-blue:') && str_contains(strtoupper($beforeTile), '#224466'), 'Existing links preserve custom colors and markers.');

IPS_SetProperty($linkedID, 'VisuToolkitColorSource', $coreID);
IPS_ApplyChanges($linkedID);
check($beforeIPS === $readIPS(), 'Full tile colors leave the IPSView page untouched.');
$autoTile = $linked->GetVisualizationTile();
check(str_contains($autoTile, '--visu-toolkit-warning:#19B8B8') && str_contains($autoTile, '--visu-toolkit-blue:#146AE3'), 'The tile uses both roles and palette entries.');
IPS_SetProperty($linkedID, 'IPSViewVisuToolkitColorSource', $coreID);
IPS_ApplyChanges($linkedID);
$autoIPS = $readIPS();
[$publicStatus, $publicPage] = mapRequest($linked, $settings['page']);
check($publicStatus === 200 && !str_contains($publicPage, '#146AE3') && !str_contains($publicPage, '#19B8B8'), 'Keep the linked palette out of the public IPSView page.');
foreach (['warning', 'neutral', 'ok', 'error', 'info', 'all', 'blue', 'orange', 'violet'] as $key) {
    check(str_contains($autoTile, '--visu-toolkit-' . $key . ':') && str_contains($autoIPS, '--visu-toolkit-' . $key . ':'), 'Missing automatic color ' . $key);
}
check($style->invoke($linked)['Warning'] === '#19B8B8' && $style->invoke($linked)['Accent'] === '#693EEC', 'Apply the automatic colors before IPSView derives its styles.');
$lookup = static function (array $elements) use (&$lookup): array
{
    $fields = [];
    foreach ($elements as $field) {
        if (isset($field['name'])) {
            $fields[$field['name']] = $field;
        }
        $fields += $lookup($field['items'] ?? []);
    }
    return $fields;
};
$formFields = $lookup(json_decode($linked->GetConfigurationForm(), true, 64, JSON_THROW_ON_ERROR)['elements']);
foreach (['VisualizationThemeWarningColor', 'IPSViewStyleAccentColor', 'TileVehicleColor', 'IPSViewDeviceColor'] as $name) {
    check(($formFields[$name]['enabled'] ?? true) === false, $name . ' must be locked when supplied by the core.');
}
check(($formFields['VisualizationThemeTextColor']['enabled'] ?? true) === true, 'Keep unmapped text colors editable.');
foreach (['Tile', 'IPSView'] as $output) {
    $svg = base64_decode(explode(',', $formFields[$output . 'MapColorGuide']['image'], 2)[1], true);
    check(str_contains($svg, '#146AE3') && str_contains($svg, '#FA9701') && str_contains($svg, '#898989'), 'Preview the linked marker colors.');
}
$coreBlue = '#1901BC';
$linked->MessageSink(time(), $coreID, IM_CHANGESETTINGS, []);
check(str_contains($readIPS(), '--visu-toolkit-blue:#1901BC') && str_contains($linked->GetVisualizationTile(), '--visu-toolkit-blue:#1901BC'), 'Palette changes update both outputs.');
$coreBlue = 'invalid';
$linked->MessageSink(time(), $coreID, IM_CHANGESETTINGS, []);
check(!str_contains($readIPS(), '--visu-toolkit-blue:') && str_contains($readIPS(), '--visu-toolkit-orange:'), 'Partial responses keep valid palette entries.');
$partial = $lookup(json_decode($linked->GetConfigurationForm(), true, 64, JSON_THROW_ON_ERROR)['elements']);
check(($partial['IPSViewDeviceColor']['enabled'] ?? true) && !$partial['TileVehicleColor']['enabled'], 'Unlock only the missing color.');
IPS_SetProperty($linkedID, 'IPSViewStyleSource', $linked::IPSVIEW_STYLE_SOURCE_LIGHT);
IPS_ApplyChanges($linkedID);
check(!str_contains($readIPS(), '--visu-toolkit-'), 'A preset is not recolored.');
IPS_SetProperty($linkedID, 'IPSViewStyleSource', $linked::IPSVIEW_STYLE_SOURCE_CUSTOM);
IPS_SetProperty($linkedID, 'VisuToolkitColorSource', 0);
IPS_SetProperty($linkedID, 'IPSViewVisuToolkitColorSource', 0);
IPS_ApplyChanges($linkedID);
check($readIPS() === $beforeIPS && tileState($linked)['presentation']['css'] === $beforeTile, 'Restore the previous custom colors exactly.');
check(GetValueString($frameID) === $loader && !in_array($coreID, IPS_GetReferenceList($linkedID), true), 'Preserve the IPSView token and release old links.');
IPS_SetProperty($linkedID, 'VisuToolkitInstance', 0);
IPS_SetProperty($linkedID, 'IPSViewVisuToolkitInstance', 0);
IPS_ApplyChanges($linkedID);
check(!str_contains($linked->GetVisualizationTile(), '#19B8B8') && !in_array($coreID, IPS_GetReferenceList($linkedID), true), 'Release colors and references.');
IPS_SetProperty($linkedID, 'EnableIPSView', false);
IPS_ApplyChanges($linkedID);
IPS_DeleteVariable($frameID);
IPS_DeleteInstance($linkedID);
IPS_DeleteInstance($coreID);
