export function getDrinkImageSearchTerm(name: string) {
  const normalized = name.trim().toLowerCase();

  const mappings: Array<{ test: RegExp; value: string }> = [
    { test: /\bcola\b|\bcoke\b/, value: "coca cola glass bottle" },
    { test: /\bpint\b|\bpintje\b|\bbeer\b/, value: "beer pint in glass" },
    { test: /\bwater\b/, value: "mineral water glass" },
    { test: /\bmojito\b/, value: "mojito cocktail" },
    {
      test: /\bcava\b|\bprosecco\b|\bchampagne\b/,
      value: "cava sparkling wine flute",
    },
    { test: /\bjenever\b|\bgin\b/, value: "gin shot glass" },
    { test: /\bbaco\b|\bbacardi\b/, value: "bacardi cola cocktail" },
    {
      test: /\bvodka\b.*\bred ?bull\b|\bred ?bull\b.*\bvodka\b/,
      value: "vodka red bull cocktail",
    },
    { test: /\bice\s*tea\b|\bicetea\b/, value: "iced tea glass" },
    { test: /\bgin\s*tonic\b|\bgintonic\b/, value: "gin tonic cocktail" },
  ];

  const match = mappings.find((entry) => entry.test.test(normalized));
  if (match) {
    return match.value;
  }

  return `${name} drankje`;
}
