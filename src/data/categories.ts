import defaults from './default-categories.json' with { type: 'json' };

export const categories = defaults.categories;

export function subcategoriesFor(name: string) {
  return categories.find(category => category.name === name)?.subcategories ?? [];
}

export const categoryNames = categories.map(c => c.name);
