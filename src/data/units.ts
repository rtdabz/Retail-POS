import defaults from './default-units.json' with { type: 'json' };

export const units = defaults.units;

function abbreviation(value: string) {
  const match = units.find(u => u.abbreviation === value || u.name.toLowerCase() === value.toLowerCase());
  if (!match) throw new Error('Unknown unit in packaging preset.');
  return match.abbreviation;
}

export function allowsFractions(unit: string) {
  const type = units.find(u => u.abbreviation === unit)?.type;
  return type === 'weight' || type === 'volume';
}

export function presetsFor(category: string) {
  const preset = defaults.packaging_presets.find(p => p.category === category);
  if (!preset) return [];
  const retailUnit = abbreviation(preset.base_retail_unit);
  return preset.wholesale_options.map(option => {
    if (abbreviation(option.capacity_unit) !== retailUnit) throw new Error('Invalid capacity unit.');
    return {
      retailUnit,
      wholesaleUnit: abbreviation(option.unit),
      sackWeightKg: String(option.capacity),
      packSize: option.pack_label,
    };
  });
}
