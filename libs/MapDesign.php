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

    /** @return list<string> Colors used by the native tile and its legend. */
    protected function VisualizationThemeFormColorRoles(): array
    {
        return array_keys(self::TILE_COLOR_AREAS);
    }

    /** @return list<string> Semantic roles used by the IPSView HTML map. */
    protected function IPSViewStyleFormColorRoles(): array
    {
        return array_keys(self::IPSVIEW_COLOR_AREAS);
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
            $this->RegisterPropertyBoolean($prefix . 'AutoSelectionContrast', false);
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
        $style[] = [
            'type'    => 'CheckBox',
            'name'    => $prefix . 'AutoSelectionContrast',
            'caption' => 'Automatically correct selection text contrast (design accent)',
            'enabled' => !$ipsView || $this->IPSViewStyleSource() === self::IPSVIEW_STYLE_SOURCE_CUSTOM
        ];
        $markers = [];
        foreach (self::POSITION_COLORS as $name => [, $caption]) {
            $markers[] = $this->MapColorField($prefix . $name, $caption);
        }
        $ownBasemap = !$ipsView || !$this->ReadPropertyBoolean('IPSViewUseTileMap');
        $basemap = $this->OpenFreeMapFormSection($prefix, $ownBasemap);
        $guide = $this->mapColorGuide($ipsView, $style, $markers, $basemap);
        return $this->VisualizationDesignerPanel(
            $ipsView,
            $ipsView ? 'IPSView designer' : 'Tile designer',
            $style,
            $guide,
            output: $output,
            typography: $ipsView ? [] : [$this->MapFontSizeField($prefix)],
            markers: [
                $this->MapMarkerSizeField($prefix),
                $this->staleMarkerBorderField($prefix),
                ['type' => 'Label', 'caption' => 'These colors apply to devices without an individual marker color.'],
                ...$markers
            ],
            sections: [$basemap]
        );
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
        $css = $ipsView ? $this->IPSViewStyleCSSVariables() . $this->VisuToolkitStatusCSS(true) : $this->VisualizationThemeCSS();
        $fontSize = $ipsView ? 'var(--ipsview-role-font-size)' : $this->MapFontSize($this->ReadPropertyInteger('TileFontSize')) . 'px';
        $css .= "\n:root{--openwoist-font-size:" . $fontSize . ';';
        foreach (['DeviceColor' => 'device', 'VehicleColor' => 'vehicle', 'StaleColor' => 'old'] as $name => $variable) {
            $value = $this->MapColorCSS($this->ReadPropertyInteger($prefix . $name));
            $css .= sprintf('--openwoist-%s:%s;', $variable, $value);
        }
        $accent = $this->VisuToolkitDesign($ipsView)['accentColor'] ?? null;
        $staleBorderMode = $this->staleMarkerBorderMode($prefix);
        return [
            'css'                   => $css . '}',
            'designAccent'          => $accent,
            'autoSelectionContrast' => $this->ReadPropertyBoolean($prefix . 'AutoSelectionContrast'),
            'basemap'               => $this->ReadOpenFreeMapDesign($basemapPrefix),
            'markerSize'            => $this->MapMarkerDiameter($this->ReadPropertyInteger($prefix . 'MarkerSize')),
            'staleMarkerOutline'    => $staleBorderMode === 'all',
            'staleMarkerBorderMode' => $staleBorderMode
        ];
    }
}
