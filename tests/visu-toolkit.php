<?php

declare(strict_types=1);

require_once (getenv('SYMCON_MODULE_CI_ROOT') ?: dirname(__DIR__, 2) . '/Symcon_ModuleCI') . '/php-tests/scripts/VisuToolkitCheck.php';
VisuToolkitCheck::colors(dirname(__DIR__));

$linkedID = IPS_CreateInstance($mapModule);
$linked = IPS\InstanceManager::getInstanceInterface($linkedID);
IPS_ApplyChanges($linkedID);
$checkOptions = static function (bool $tile, bool $ipsView) use ($linked): void
{
    $form = $linked->GetConfigurationForm();
    foreach (['Tile' => $tile, 'IPSView' => $ipsView] as $output => $visible) {
        $prefix = $output === 'Tile' ? '' : $output;
        check(str_contains($form, '"' . $prefix . 'VisuToolkitDesignSelection"') === $visible, $output . ' source visibility.');
        check(str_contains($form, '"' . $output . 'AutoSelectionContrast"') === $visible, $output . ' contrast follows its source.');
    }
};
$checkOptions(false, false);
IPS_SetProperty($linkedID, 'TileAutoSelectionContrast', true);
IPS_SetProperty($linkedID, 'VisuToolkitColorSource', 99999);
IPS_ApplyChanges($linkedID);
$checkOptions(true, false);
IPS_SetProperty($linkedID, 'VisuToolkitColorSource', -1);
IPS_SetProperty($linkedID, 'IPSViewVisuToolkitInstance', 99999);
IPS_ApplyChanges($linkedID);
$checkOptions(false, true);
check(IPS_GetProperty($linkedID, 'TileAutoSelectionContrast'), 'Hiding the option preserves the saved contrast setting.');
IPS_SetProperty($linkedID, 'IPSViewVisuToolkitInstance', 0);
IPS_SetProperty($linkedID, 'TileAutoSelectionContrast', false);
IPS_ApplyChanges($linkedID);

require __DIR__ . '/visu-core.php';

VisuToolkitCheck::form(json_decode($linked->GetConfigurationForm(), true, 512, JSON_THROW_ON_ERROR)['elements'], $coreID);
$checkOptions(true, true);
$style = new ReflectionMethod($linked, 'IPSViewResolvedStyle');
$previous = $style->invoke($linked);
foreach (['', 'IPSView'] as $output) {
    check(IPS_GetProperty($linkedID, $output . 'VisuToolkitUseDesign') === false, 'Full design is opt-in for each output.');
}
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
$readIPSPresentation = static function () use ($settings, $linked): array
{
    [$status, $response] = mapRequest($linked, dirname($settings['page']) . '/state', token: $settings['token']);
    check($status === 200, 'The map state remains accessible.');
    return json_decode($response, true, 64, JSON_THROW_ON_ERROR)['presentation'];
};
$readIPS = static fn (): string => $readIPSPresentation()['css'];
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
    check(!IPS_GetProperty($linkedID, $output . 'AutoSelectionContrast'), 'Contrast correction is opt-in.');
    $svg = base64_decode(explode(',', $formFields[$output . 'MapColorGuide']['image'], 2)[1], true);
    check(str_contains($svg, 'stroke="#693EEC"'), 'Use palette violet without a design accent.');
    check(str_contains($svg, '#146AE3') && str_contains($svg, '#FA9701') && str_contains($svg, '#898989'), 'Preview the linked marker colors.');
}
// Exercise the actual multi-property choices with an existing status-only link.
$readFields = static fn (): array => $lookup(json_decode($linked->GetConfigurationForm(), true, 64, JSON_THROW_ON_ERROR)['elements']);
$selectDesign = static function (string $prefix, bool $enabled) use ($linkedID, $coreID, $formFields): void
{
    $picker = $formFields[$prefix . 'VisuToolkitDesignSelection'];
    check($picker['type'] === 'Select', 'Use the shared design selector.');
    $options = array_map(static fn (array $option): array => array_column($option['value'], 'value', 'name'), $picker['options']);
    $source = $prefix . 'VisuToolkitColorSource';
    $mode = $prefix . 'VisuToolkitUseDesign';
    check(array_column($options, $source) === [-1, 0, $coreID, $coreID] && array_column($options, $mode) === [false, false, false, true], 'Offer legacy, local, colors and full design independently.');
    foreach ($options[$enabled ? 3 : 2] as $property => $value) {
        IPS_SetProperty($linkedID, $property, $value);
    }
    IPS_ApplyChanges($linkedID);
};
$selectDesign('', true);
$oldCorePanel = $readFields()['TileDesignerColors'];
check(preg_grep('/Visu Toolkit.*1\.5/', array_column($oldCorePanel['items'], 'caption')) && $linked->GetVisualizationTile() === $autoTile, 'A colors-only core keeps its palette without a design.');
$coreDesign = testMapDesign();
$linked->MessageSink(time(), $coreID, IM_CHANGESETTINGS, []);
$designTile = $linked->GetVisualizationTile();
check(str_contains($designTile, '--symc-background:#EAF2F9') && str_contains($designTile, '--symc-text:#193754') && str_contains($designTile, '--symc-radius-small:6px'), 'Apply the design above the local tile theme.');
check($readIPS() === $autoIPS, 'Tile design changes leave IPSView in color mode.');
$selectDesign('IPSView', true);
$designStyle = $style->invoke($linked);
check($designStyle['PageBackground'] === '#EAF2F9' && $designStyle['BorderRadius'] === 9.0 && $designStyle['Accent'] === '#005B70', 'Resolve the IPSView custom style using the same design.');
check(str_contains($readIPS(), '#EAF2F9') && !str_contains(mapRequest($linked, $settings['page'])[1], '#EAF2F9'), 'Deliver IPSView design values only in the authenticated map state.');
$fullFields = $readFields();
foreach (['Tile', 'IPSView'] as $output) {
    $option = $fullFields[$output . 'AutoSelectionContrast'];
    check($option['type'] === 'CheckBox' && $option['enabled'], 'Expose a contrast switch per output.');
    $svg = base64_decode(explode(',', $fullFields[$output . 'MapColorGuide']['image'], 2)[1], true);
    check(str_contains($svg, 'stroke="#005B70"') && !str_contains($svg, '#693EEC'), 'Show the design accent in each guide.');
}
check(tileState($linked)['presentation']['designAccent'] === '#005B70' && $readIPSPresentation()['designAccent'] === '#005B70', 'Prefer the linked accent in both maps.');
IPS_SetProperty($linkedID, 'IPSViewAutoSelectionContrast', true);
IPS_ApplyChanges($linkedID);
check($readIPSPresentation()['autoSelectionContrast'] && !tileState($linked)['presentation']['autoSelectionContrast'], 'Changing IPSView contrast leaves the tile unchanged.');
IPS_SetProperty($linkedID, 'TileAutoSelectionContrast', true);
IPS_SetProperty($linkedID, 'IPSViewAutoSelectionContrast', false);
IPS_ApplyChanges($linkedID);
check(!$readIPSPresentation()['autoSelectionContrast'] && tileState($linked)['presentation']['autoSelectionContrast'], 'Changing tile contrast leaves IPSView unchanged.');
IPS_SetProperty($linkedID, 'TileAutoSelectionContrast', false);
IPS_ApplyChanges($linkedID);
foreach (['TileDesignerColors', 'IPSViewDesignerStyle'] as $panel) {
    check(str_contains(json_encode($fullFields[$panel], JSON_UNESCAPED_SLASHES), '16/16'), 'Show the full parameter count in ' . $panel);
}
foreach (['VisualizationThemeBackgroundColor', 'IPSViewStyleTextColor', 'IPSViewStyleBorderRadius'] as $field) {
    check(!$fullFields[$field]['enabled'], 'Lock inherited ' . $field);
}
foreach (['TileMarkerSize', 'IPSViewMarkerSize', 'VisualizationThemeHeadingColor', 'IPSViewStyleBorderColor'] as $field) {
    check(isset($fullFields[$field]) && ($fullFields[$field]['enabled'] ?? true), 'Retain local control of ' . $field);
}
IPS_SetProperty($linkedID, 'IPSViewStyleSource', $linked::IPSVIEW_STYLE_SOURCE_LIGHT);
IPS_ApplyChanges($linkedID);
check(!$readFields()['IPSViewAutoSelectionContrast']['enabled'] && $readIPSPresentation()['designAccent'] === null, 'Presets retain their own selection style.');
check(!str_contains($readIPS(), '#EAF2F9') && !$readFields()['IPSViewVisuToolkitDesignSelection']['enabled'], 'Protect a preset and its designer.');
IPS_SetProperty($linkedID, 'IPSViewStyleSource', $linked::IPSVIEW_STYLE_SOURCE_CUSTOM);
IPS_ApplyChanges($linkedID);
check($style->invoke($linked) === $designStyle, 'Returning to the custom style restores the linked design.');
check(in_array($visualizationID, IPS_GetReferenceList($linkedID), true), 'Watch the visualization supplying the design.');
$coreDesign = ['borderRadius' => 0, 'defaultCardColor' => '#135779'];
$linked->MessageSink(time(), $visualizationID, IM_CHANGESETTINGS, []);
check(tileState($linked)['presentation']['designAccent'] === null && $readIPSPresentation()['designAccent'] === null, 'Release the design accent on partial updates.');
check(str_contains($readIPS(), '#135779') && str_contains($linked->GetVisualizationTile(), '--symc-radius-medium:0px'), 'Refresh both maps on design-only changes including square corners.');
check(!str_contains($linked->GetVisualizationTile(), '#193754') && !str_contains($readIPS(), '#193754'), 'A partial response removes stale text colors.');
$linked->MessageSink(time(), $visualizationID, OM_UNREGISTER, []);
check($readIPS() === $autoIPS && $linked->GetVisualizationTile() === $autoTile, 'Losing the visualization preserves the independent palette.');
check(IPS_GetProperty($linkedID, 'VisuToolkitUseDesign') && IPS_GetProperty($linkedID, 'IPSViewVisuToolkitUseDesign'), 'An outage must not rewrite the selection.');
$linked->MessageSink(time(), $coreID, IM_CHANGESETTINGS, []);
check(str_contains($readIPS(), '#135779'), 'Refresh the design when the core restores its link.');
$selectDesign('', false);
check(str_contains($readIPS(), '#135779') && $linked->GetVisualizationTile() === $autoTile, 'Keep the IPSView link when the tile returns to color mode.');
$selectDesign('IPSView', false);
check($readIPS() === $autoIPS && $linked->GetVisualizationTile() === $autoTile, 'Restore both original color-only maps without changing saved settings.');
check(!in_array($visualizationID, IPS_GetReferenceList($linkedID), true), 'Release the visualization in color-only mode.');
unset($coreDesign);

$coreBlue = '#1901BC';
$linked->MessageSink(time(), $coreID, IM_CHANGESETTINGS, []);
check(str_contains($readIPS(), '--visu-toolkit-blue:#1901BC') && str_contains($linked->GetVisualizationTile(), '--visu-toolkit-blue:#1901BC'), 'Palette changes update both outputs.');
$coreBlue = 'invalid';
$linked->MessageSink(time(), $coreID, IM_CHANGESETTINGS, []);
check(!str_contains($readIPS(), '--visu-toolkit-blue:') && str_contains($readIPS(), '--visu-toolkit-orange:'), 'Partial responses keep valid palette entries.');
$partial = $readFields();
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
IPS_DeleteInstance($visualizationID);
