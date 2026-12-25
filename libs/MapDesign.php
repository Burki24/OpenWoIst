<?php

declare(strict_types=1);

namespace OpenWoIst;

trait MapDesign
{
    private const DEFAULT_MARKER_SIZE = 22;

    private const POSITION_COLORS = [
        'DeviceColor'  => [0x17636C, 'Device marker color'],
        'VehicleColor' => [0xAE4E25, 'Vehicle marker color'],
        'StaleColor'   => [0x626F74, 'Last known marker color']
    ];

    public function UpdateIPSViewBasemapForm(bool $UseTileMap): void
    {
        $this->DebugFlowCall(__FUNCTION__, __LINE__, function () use ($UseTileMap): void
        {
            foreach ($this->OpenFreeMapPropertyNames() as $name) {
                $this->UpdateFormField('IPSView' . $name, 'enabled', !$UseTileMap);
            }
        }, true);
    }

    /** This HTML map uses the semantic colors of the shared IPSView style. */
    protected function IPSViewStyleNativeFamilyNames(): array
    {
        return [];
    }

    private function registerMapDesign(): void
    {
        $this->RegisterVisualizationThemeProperties();
        $this->RegisterIPSViewStyleProperties();
        $this->RegisterPropertyBoolean('IPSViewUseTileMap', true);
        $this->RegisterPropertyInteger('TileFontSize', 14);
        foreach (['Tile', 'IPSView'] as $prefix) {
            $this->RegisterOpenFreeMapProperties($prefix);
            $this->RegisterPropertyInteger($prefix . 'MarkerSize', self::DEFAULT_MARKER_SIZE);
            $this->RegisterPropertyBoolean($prefix . 'StaleMarkerOutline', false);
            $this->RegisterPropertyString($prefix . 'StaleMarkerBorderMode', '');
            foreach (self::POSITION_COLORS as $name => [$default]) {
                $this->RegisterPropertyInteger($prefix . $name, $default);
            }
        }
    }

    private function configureMarkerLists(array $items): array
    {
        foreach ($items as &$item) {
            if ($item['type'] === 'List') {
                foreach ($item['columns'] as $column) {
                    if (($column['edit']['type'] ?? '') === 'SelectColor' && str_ends_with($column['name'], 'MarkerColor')) {
                        $item = MarkerAppearance::listFields($item);
                        break;
                    }
                }
            } elseif (isset($item['items'])) {
                $item['items'] = $this->configureMarkerLists($item['items']);
            }
        }
        unset($item);
        return $items;
    }

    private function mapDesigner(bool $ipsView): array
    {
        $prefix = $ipsView ? 'IPSView' : 'Tile';
        $output = $ipsView
            ? $this->IPSViewHTMLPageFormItems($this->Translate('Use the generated OpenWoIst variable as WebContent in IPSView.'))
            : [];
        if ($ipsView) {
            $output[] = ['type' => 'ValidationTextBox', 'name' => 'IPSViewServerURL', 'caption' => 'Symcon server URL for IPSView (optional)'];
            $output[] = ['type' => 'Label', 'caption' => 'Set the reachable HTTP(S) server origin if the IPSView client cannot infer it.'];
            $output[] = ['type' => 'CheckBox', 'name' => 'IPSViewUseTileMap', 'caption' => 'Use the tile basemap profile',
                'onChange'      => 'OWIS_UpdateIPSViewBasemapForm($id, $IPSViewUseTileMap);'];
            $output[] = ['type' => 'Label', 'caption' => 'The IPSView style and markers are independent of the basemap profile.'];
        }

        $style = $ipsView ? $this->IPSViewStyleFormItems() : $this->VisualizationThemeFormItems();
        if (!$ipsView) {
            $style[] = $this->MapFontSizeField($prefix);
        }
        $markers = [];
        foreach (self::POSITION_COLORS as $name => [, $caption]) {
            $markers[] = $this->MapColorField($prefix . $name, $caption);
        }
        $ownBasemap = !$ipsView || !$this->ReadPropertyBoolean('IPSViewUseTileMap');
        $basemap = $this->OpenFreeMapFormSection($prefix, $ownBasemap);
        return [
            'type'    => 'ExpansionPanel',
            'caption' => $ipsView ? 'IPSView designer' : 'Tile designer',
            'items'   => [
                ...$output,
                ['type' => 'ExpansionPanel', 'caption' => $ipsView ? 'IPSView style' : 'Tile style', 'items' => $style],
                ['type' => 'ExpansionPanel', 'caption' => 'Map markers', 'items' => [
                    $this->MapMarkerSizeField($prefix),
                    $this->staleMarkerBorderField($prefix),
                    ['type' => 'Label', 'caption' => 'These colors apply to devices without an individual marker color.'],
                    ...$markers
                ]],
                $basemap,
                $this->mapColorGuide($ipsView, $style, $markers, $basemap)
            ]
        ];
    }

    private function staleMarkerBorderMode(string $prefix): string
    {
        $mode = $this->ReadPropertyString($prefix . 'StaleMarkerBorderMode');
        return $this->MapBorderMode($mode, $this->ReadPropertyBoolean($prefix . 'StaleMarkerOutline'));
    }

    private function staleMarkerBorderField(string $prefix): array
    {
        $stored = $this->ReadPropertyString($prefix . 'StaleMarkerBorderMode');
        $effective = $this->staleMarkerBorderMode($prefix);
        // Keep the legacy selection until a different mode is chosen.
        $values = ['off' => 'off', 'custom' => 'custom', 'all' => 'all'];
        $values[$effective] = $stored;
        return $this->MapBorderField($prefix . 'StaleMarkerBorderMode', $values);
    }

    private function mapPresentation(bool $ipsView): array
    {
        $prefix = $ipsView ? 'IPSView' : 'Tile';
        $basemapPrefix = $ipsView && $this->ReadPropertyBoolean('IPSViewUseTileMap') ? 'Tile' : $prefix;
        $css = $ipsView ? $this->IPSViewStyleCSSVariables() : $this->VisualizationThemeCSS();
        $fontSize = $ipsView ? 'var(--ipsview-role-font-size)' : $this->MapFontSize($this->ReadPropertyInteger('TileFontSize')) . 'px';
        $css .= "\n:root{--openwoist-font-size:" . $fontSize . ';';
        foreach (['DeviceColor' => 'device', 'VehicleColor' => 'vehicle', 'StaleColor' => 'old'] as $name => $variable) {
            $value = $this->MapColorCSS($this->ReadPropertyInteger($prefix . $name));
            $css .= sprintf('--openwoist-%s:%s;', $variable, $value);
        }
        $staleBorderMode = $this->staleMarkerBorderMode($prefix);
        return [
            'css'                   => $css . '}',
            'basemap'               => $this->ReadOpenFreeMapDesign($basemapPrefix),
            'markerSize'            => $this->MapMarkerDiameter($this->ReadPropertyInteger($prefix . 'MarkerSize')),
            'staleMarkerOutline'    => $staleBorderMode === 'all',
            'staleMarkerBorderMode' => $staleBorderMode
        ];
    }
}
