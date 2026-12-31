<?php

declare(strict_types=1);

final class TestVisuCore extends IPSModuleStrict
{
    public function Create(): void
    {
        parent::Create();
        $this->RegisterPropertyInteger('Visualization', 0);
    }

    public function ApplyChanges(): void
    {
        parent::ApplyChanges();
        $this->SetStatus(102);
    }
}

function WWXVT_GetColors(int $instanceID): string
{
    $data = [
        'version' => 1,
        'roles'   => ['warning' => $GLOBALS['coreWarning'], 'ok' => '#AABBDD', 'info' => '#2664CA', 'error' => '#B01010', 'all' => '#8756AA', 'neutral' => '#898989'],
        'palette' => ['blue' => $GLOBALS['coreBlue'], 'orange' => '#FA9701', 'violet' => '#693EEC']
    ];
    if (isset($GLOBALS['coreDesign'])) {
        $data['design'] = $GLOBALS['coreDesign'];
    }
    return json_encode($data, JSON_THROW_ON_ERROR);
}

function testMapDesign(): array
{
    return [
        'primaryBackgroundColor'   => '#122436',
        'primaryTextColor'         => '#FFFFFF',
        'secondaryBackgroundColor' => '#DDE8F3',
        'secondaryTextColor'       => '#132334',
        'accentColor'              => '#005B70',
        'onAccentColor'            => '#FFFFFF',
        'defaultCardColor'         => '#EAF2F9',
        'onDefaultCardColor'       => '#193754',
        'onDarkCardColor'          => '#FFFFFF',
        'onLightCardColor'         => '#000000',
        'errorColor'               => '#B60000',
        'onErrorColor'             => '#FFFFFF',
        'defaultChartColor'        => '#126843',
        'borderRadius'             => 3,
        'titleSizeStrategy'        => 2,
        'fixedTitleSizeIndex'      => 1
    ];
}

$coreModule = '{C0B877FD-7401-CC8A-068A-14DD88B619F5}';
$modules = $metadata->getValue();
$modules[$coreModule] = array_replace($modules[$mapModule], ['Class' => TestVisuCore::class, 'ModuleID' => $coreModule, 'ModuleName' => 'Visu Core']);
$tileModule = '{B5B875BB-9B76-45FD-4E67-2607E45B3AC4}';
$modules[$tileModule] = array_replace($modules[$mapModule], ['Class' => TestVisuCore::class, 'ModuleID' => $tileModule, 'ModuleName' => 'Tile Visualization']);
$metadata->setValue(null, $modules);
$visualizationID = IPS_CreateInstance($tileModule);
IPS_ApplyChanges($visualizationID);
$coreID = IPS_CreateInstance($coreModule);
IPS_SetProperty($coreID, 'Visualization', $visualizationID);
IPS_ApplyChanges($coreID);
$coreWarning = '#BD7609';
$coreBlue = '#146AE3';
