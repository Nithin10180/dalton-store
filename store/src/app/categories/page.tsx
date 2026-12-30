import { getCatalogue, groupToSlug } from "@/lib/catalogue";
import { CategoryDirectory } from "@/components/CategoryDirectory";

export const metadata = { title: "All categories" };

export default function CategoriesPage() {
  const catalog = getCatalogue();
  const departments = catalog.departments.map(
    ({ key, display, slug, coverId, groups }) => ({
      key,
      display,
      slug,
      image: catalog.productById.get(coverId)?.image,
      groups: Object.entries(groups).map(([name, count]) => ({
        name,
        count,
        slug: groupToSlug(name),
      })),
    })
  );
  return <CategoryDirectory departments={departments} />;
}
