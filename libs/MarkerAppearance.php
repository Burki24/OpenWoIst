<?php

declare(strict_types=1);

namespace OpenWoIst;

final class MarkerAppearance
{
    public const DEFAULTS = ['MarkerSymbol' => 'default', 'MarkerInitials' => ''];
    private const SYMBOLS = [
        'default'  => 'Standard marker',
        'initials' => 'Initials',
        'car'      => 'Car symbol',
        'person'   => 'Person symbol',
        'phone'    => 'Phone symbol',
        'paw'      => 'Paw symbol'
    ];

    public static function formFields(string $prefix = ''): array
    {
        $options = [];
        foreach (self::SYMBOLS as $value => $caption) {
            $options[] = ['caption' => $caption, 'value' => $value];
        }
        return [
            ['type' => 'Select', 'name' => $prefix . 'MarkerSymbol', 'caption' => 'Marker symbol', 'options' => $options],
            ['type' => 'ValidationTextBox', 'name' => $prefix . 'MarkerInitials', 'caption' => 'Marker initials (up to 3 letters or digits)']
        ];
    }

    public static function listFields(array $list): array
    {
        if (!isset($list['form'])) {
            $list['form'] = [];
            foreach ($list['columns'] as $column) {
                if (isset($column['edit']) && ($column['visible'] ?? true)) {
                    $list['form'][] = $column['edit'] + ['name' => $column['name'], 'caption' => $column['caption']];
                }
            }
        }
        foreach (self::formFields() as $field) {
            $name = $field['name'];
            $list['columns'][] = ['name' => $name, 'visible' => false, 'add' => self::DEFAULTS[$name], 'save' => true];
            $list['form'][] = $field;
        }
        foreach ($list['values'] ?? [] as $index => $row) {
            $list['values'][$index] = self::settings($row) + $row;
        }
        return $list;
    }

    public static function settings(array $row): array
    {
        $symbol = $row['MarkerSymbol'] ?? null;
        $initials = is_string($row['MarkerInitials'] ?? null) ? trim($row['MarkerInitials']) : '';
        return [
            'MarkerSymbol'   => is_string($symbol) && isset(self::SYMBOLS[$symbol]) ? $symbol : 'default',
            'MarkerInitials' => strlen($initials) <= 48 && preg_match('/\A(?:[\p{L}\p{N}]\p{M}*){1,3}\z/u', $initials) === 1 ? $initials : ''
        ];
    }

    public static function objectFields(array $row): array
    {
        ['MarkerSymbol' => $symbol, 'MarkerInitials' => $initials] = self::settings($row);
        return match ($symbol) {
            'default'  => [],
            'initials' => $initials === '' ? [] : ['markerInitials' => $initials],
            default    => ['markerSymbol' => $symbol]
        };
    }
}
