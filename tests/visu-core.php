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
    return json_encode([
        'version' => 1,
        'roles'   => ['warning' => $GLOBALS['coreWarning'], 'ok' => '#AABBDD', 'info' => '#2664CA', 'error' => '#B01010', 'all' => '#8756AA', 'neutral' => '#898989'],
        'palette' => ['blue' => $GLOBALS['coreBlue'], 'orange' => '#FA9701', 'violet' => '#693EEC']
    ], JSON_THROW_ON_ERROR);
}

$coreModule = '{C0B877FD-7401-CC8A-068A-14DD88B619F5}';
$modules = $metadata->getValue();
$modules[$coreModule] = array_replace($modules[$mapModule], ['Class' => TestVisuCore::class, 'ModuleID' => $coreModule, 'ModuleName' => 'Visu Core']);
$metadata->setValue(null, $modules);
$coreID = IPS_CreateInstance($coreModule);
IPS_ApplyChanges($coreID);
$coreWarning = '#BD7609';
$coreBlue = '#146AE3';
