import { Catalog } from "@/components/catalog";
export const metadata = { title: "Shop" };

export default async function CatalogPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const values = await searchParams;
  const filters = Object.fromEntries(["q", "category", "brand", "sort"].map((key) => [key, typeof values[key] === "string" ? values[key] : undefined]));
  return <Catalog key={JSON.stringify(filters)} filters={filters} />;
}

