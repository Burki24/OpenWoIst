<?php

declare(strict_types=1);

final class TestVisuCore extends IPSModuleStrict
{
    public function ApplyChanges(): void
    {
        parent::ApplyChanges();
        $this->SetStatus(102);
    }
}

function WWXVT_GetColors(int $instanceID): string
{
    return json_encode(['version' => 1, 'roles' => ['warning' => $GLOBALS['coreWarning'], 'ok' => '#AABBDD']], JSON_THROW_ON_ERROR);
}

$coreModule = '{C0B877FD-7401-CC8A-068A-14DD88B619F5}';
$modules = $metadata->getValue();
$modules[$coreModule] = array_replace($modules[$mapModule], ['Class' => TestVisuCore::class, 'ModuleID' => $coreModule, 'ModuleName' => 'Visu Core']);
$metadata->setValue(null, $modules);
$coreID = IPS_CreateInstance($coreModule);
IPS_ApplyChanges($coreID);
$coreWarning = '#BD7609';
$linkedID = IPS_CreateInstance($mapModule);
$linked = IPS\InstanceManager::getInstanceInterface($linkedID);
IPS_ApplyChanges($linkedID);
$style = new ReflectionMethod($linked, 'IPSViewResolvedStyle');
$previous = $style->invoke($linked);
$fields = $linked->GetConfigurationForm();
check(str_contains($fields, '"VisuToolkitInstance"') && str_contains($fields, '"IPSViewVisuToolkitInstance"'), 'Select a core for either designer.');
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
IPS_SetProperty($linkedID, 'VisuToolkitInstance', 0);
IPS_SetProperty($linkedID, 'IPSViewVisuToolkitInstance', 0);
IPS_ApplyChanges($linkedID);
check(!str_contains($linked->GetVisualizationTile(), '#19B8B8') && !in_array($coreID, IPS_GetReferenceList($linkedID), true), 'Release colors and references.');
IPS_DeleteInstance($linkedID);
IPS_DeleteInstance($coreID);
