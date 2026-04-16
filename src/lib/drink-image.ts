const WIKIMEDIA_API = "https://commons.wikimedia.org/w/api.php";
import { getDrinkImageSearchTerm } from "./drink-image-terms";

export async function findDrinkImageUrl(name: string): Promise<string | null> {
  const results = await searchDrinkImageOptions(name, 8);
  return results[0] ?? null;
}

export async function searchDrinkImageOptions(
  queryInput: string,
  limit = 12,
): Promise<string[]> {
  const normalized = queryInput.trim();
  if (!normalized) {
    return [];
  }

  const query = `${getDrinkImageSearchTerm(normalized)} drink`;
  const params = new URLSearchParams({
    action: "query",
    format: "json",
    origin: "*",
    generator: "search",
    gsrsearch: query,
    gsrnamespace: "6",
    gsrlimit: String(Math.min(Math.max(limit, 1), 20)),
    prop: "imageinfo",
    iiprop: "url",
  });

  try {
    const response = await fetch(`${WIKIMEDIA_API}?${params.toString()}`);
    if (!response.ok) {
      return [];
    }

    const data = (await response.json()) as {
      query?: {
        pages?: Record<string, { imageinfo?: Array<{ url?: string }> }>;
      };
    };

    const pages = data.query?.pages;
    if (!pages) {
      return [];
    }

    return Object.values(pages)
      .map((page) => page.imageinfo?.[0]?.url)
      .filter((url): url is string =>
        Boolean(url && /\.(jpg|jpeg|png|webp)$/i.test(url)),
      );
  } catch {
    return [];
  }
}
