import { Suspense } from "react";
import type { Metadata } from "next";
import type { RouteProps } from "@/types/api"
import { getCategories } from "@/services/category.service";
import { getProducts } from "@/services/product.service";
import { PageHeader } from "@/components/modules/motion";
import ProductsList from "@/components/template/products/productsList";
import { getParam } from "@/utils/helper";
import type { ProductCategoryNode } from "@/types/category"

const INTRO = "Loose-leaf teas, coffee and small pantry things, picked by the people who brew them."

const readCategory = async (searchParams: RouteProps["searchParams"]): Promise<ProductCategoryNode | undefined> => {
    const slug = getParam((await searchParams)?.category)?.trim()
    if (!slug) return
    const flatten = (nodes: ProductCategoryNode[]): ProductCategoryNode[] => nodes.flatMap(node => [node, ...flatten(node.children ?? [])])
    return flatten(await getCategories()).find(node => node.slug === slug)
}

export async function generateMetadata({ searchParams }: Pick<RouteProps, "searchParams">): Promise<Metadata> {
    const sp = await searchParams
    const category = await readCategory(searchParams)
    const filtered = Boolean(getParam(sp?.q) || getParam(sp?.min) || getParam(sp?.max) || getParam(sp?.sort))
    const title = category ? `${category.name} | Store` : "Store"
    const description = category
        ? `${category.name} from Blue Tea: loose-leaf teas, coffee and pantry things, picked by the people who brew them.`
        : INTRO

    return {
        title,
        description,
        alternates: { canonical: category ? `/products?category=${encodeURIComponent(category.slug)}` : "/products" },
        robots: filtered ? { index: false, follow: true } : undefined,
        openGraph: { title, description, url: "/products", type: "website" },
        twitter: { card: "summary", title, description },
    };
}

export default async function page({ searchParams }: Pick<RouteProps, "searchParams">) {
    const category = await readCategory(searchParams)
    const [firstPage, categories] = await Promise.all([
        getProducts(category?.slug).catch(() => null),
        getCategories(),
    ])

    return (
        <>
            <PageHeader compact
                crumbs={category ? ["Store", category.name] : ["Store"]}
                title={category?.name || "The store"}
                intro={INTRO} />
            <Suspense>
                <ProductsList initialPage={firstPage} initialCategory={category?.slug} categories={categories} />
            </Suspense>
        </>
    );
}
