import { useMemo, useState } from "react";
import { useNavigate, useSearchParams, useParams } from "react-router-dom";
import { Search, SlidersHorizontal, ArrowUpDown, PackageOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePublicProducts } from "@/hooks/usePublicData";
import { useSelector } from "react-redux";
import type { RootState } from "@/redux/store";
import { PRODUCT_TYPES } from "@/components/product/Types";
import { PRODUCT_TYPE_META } from "@/components/product/Productmeta";
import MarketplaceProductCard from "@/components/product/MarketplaceProductCard";

type SortOption = "newest" | "popular" | "price-low" | "price-high";

export default function ExploreProductsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { category: routeCategory } = useParams();
  const { products, loading } = usePublicProducts();
  const creators = useSelector((state: RootState) => state.publicPartners.partners);
  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [sort, setSort] = useState<SortOption>("newest");
  const selectedCategory = routeCategory ?? searchParams.get("category") ?? "all";

  const visibleProducts = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    const matchingProducts = products.filter((product) => {
      const matchesCategory =
        selectedCategory === "all" || product.type === selectedCategory;
      const matchesQuery =
        !normalizedQuery ||
        `${product.title} ${product.description} ${PRODUCT_TYPE_META[product.type]?.label ?? ""}`
          .toLowerCase()
          .includes(normalizedQuery);
      return product.status === "published" && matchesCategory && matchesQuery;
    });

    return matchingProducts.sort((a, b) => {
      if (sort === "price-low") return a.price - b.price;
      if (sort === "price-high") return b.price - a.price;
      if (sort === "popular") return (b.totalSales ?? 0) - (a.totalSales ?? 0);
      return (b.createdAt ?? "").localeCompare(a.createdAt ?? "");
    });
  }, [products, query, selectedCategory, sort]);

  const setCategory = (category: string) => {
    const nextParams = new URLSearchParams(searchParams);
    if (category === "all") nextParams.delete("category");
    else nextParams.set("category", category);
    if (query.trim()) nextParams.set("q", query.trim());
    else nextParams.delete("q");
    const queryString = nextParams.toString();
    navigate(queryString ? `/products?${queryString}` : "/products");
  };

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">

      <section className="border-b border-indigo-100 bg-gradient-to-br from-indigo-50 via-white to-cyan-50">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-indigo-600">SelloraAI Marketplace</p>
          <h1 className="mt-3 text-3xl font-semibold tracking-tight sm:text-4xl">Explore digital products</h1>
          <p className="mt-3 max-w-2xl text-slate-600">
            Discover courses, templates, source code, ebooks and other useful resources from creators.
          </p>

          <div className="mt-7 flex max-w-3xl flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search products..."
                aria-label="Search products"
                className="h-11 border-slate-200 bg-white pl-10"
              />
            </div>
            <label className="relative flex h-11 items-center gap-2 rounded-md border border-slate-200 bg-white px-3 text-sm text-slate-600">
              <ArrowUpDown className="h-4 w-4" />
              <span className="sr-only">Sort products</span>
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value as SortOption)}
                className="h-full min-w-36 bg-transparent pr-2 outline-none"
                aria-label="Sort products"
              >
                <option value="newest">Newest</option>
                <option value="popular">Most popular</option>
                <option value="price-low">Price: low to high</option>
                <option value="price-high">Price: high to low</option>
              </select>
            </label>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="mb-6 flex items-center gap-2 text-sm font-medium text-slate-700">
          <SlidersHorizontal className="h-4 w-4" />
          <span>Categories</span>
        </div>
        <div className="mb-8 flex gap-2 overflow-x-auto pb-2">
          <button
            type="button"
            onClick={() => setCategory("all")}
            className={`shrink-0 rounded-full border px-4 py-2 text-sm transition ${selectedCategory === "all" ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300"}`}
          >
            All products
          </button>
          {PRODUCT_TYPES.map(({ value, label }) => (
            <button
              type="button"
              key={value}
              onClick={() => setCategory(value)}
              className={`shrink-0 rounded-full border px-4 py-2 text-sm transition ${selectedCategory === value ? "border-indigo-600 bg-indigo-600 text-white" : "border-slate-200 bg-white text-slate-600 hover:border-indigo-300"}`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-lg font-semibold">Products</h2>
          <p className="text-sm text-slate-500">{visibleProducts.length} found</p>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-label="Loading products">
            {Array.from({ length: 8 }, (_, index) => (
              <div key={index} className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <div className="h-44 animate-pulse bg-slate-100" />
                <div className="space-y-3 p-5">
                  <div className="h-3 w-20 animate-pulse rounded bg-slate-100" />
                  <div className="h-5 w-3/4 animate-pulse rounded bg-slate-100" />
                  <div className="h-4 w-full animate-pulse rounded bg-slate-100" />
                </div>
              </div>
            ))}
          </div>
        ) : visibleProducts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
            {products.length === 0 ? (
              <>
                <PackageOpen className="mx-auto h-10 w-10 text-slate-300" />
                <h3 className="mt-4 font-semibold">No products published yet</h3>
                <p className="mt-2 text-sm text-slate-500">Check back soon to discover products from creators.</p>
              </>
            ) : (
              <>
                <Search className="mx-auto h-10 w-10 text-slate-300" />
                <h3 className="mt-4 font-semibold">No matching products</h3>
                <p className="mt-2 text-sm text-slate-500">Try another search or choose a different category.</p>
                <Button className="mt-5 bg-indigo-600 hover:bg-indigo-700" onClick={() => { setQuery(""); setCategory("all"); }}>
                  Clear filters
                </Button>
              </>
            )}
          </div>
        ) : (
          <div className={visibleProducts.length === 1 ? "flex justify-center" : "grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"}>
            {visibleProducts.map((product) => {
              return (
                <MarketplaceProductCard
                  key={product._id ?? product.slug}
                  product={product}
                  creatorName={creators.find((creator) => creator._id === product.partnerId)?.name}
                  onClick={() => navigate(`/products/${product.slug}`)}
                />
              );
            })}
          </div>
        )}
      </section>
    </main>
  );
}
